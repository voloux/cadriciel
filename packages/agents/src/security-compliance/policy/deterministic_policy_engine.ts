import { ContentGuardrailPipeline } from "./content_guardrail_pipeline.js";

import type {
  PolicyDecision,
  PolicyEngine,
  PolicyEvaluationContext,
} from "../../contracts/index.js";
import type { PolicyRule } from "../types/policy_rule.js";

export class DeterministicPolicyEngine implements PolicyEngine {
  readonly #guardrails: ContentGuardrailPipeline;
  readonly #rules: PolicyRule[] = [];
  readonly #humanApprovalTriggers: Set<string>;
  readonly #piiRedactionMode: "strict" | "standard" | "off";
  readonly #allowedToolIds?: Set<string>;

  constructor(options?: {
    readonly guardrails?: ContentGuardrailPipeline;
    readonly rules?: readonly PolicyRule[];
    readonly humanApprovalRequiredFor?: readonly string[];
    readonly piiRedactionMode?: "strict" | "standard" | "off";
    readonly allowedToolIds?: readonly string[];
  }) {
    this.#guardrails = options?.guardrails ?? new ContentGuardrailPipeline();
    if (options?.rules !== undefined) {
      this.#rules.push(...options.rules);
      this.#rules.sort((a, b) => a.priority - b.priority);
    }
    this.#humanApprovalTriggers = new Set(
      options?.humanApprovalRequiredFor ?? ["destructive", "external-comms"],
    );
    this.#piiRedactionMode = options?.piiRedactionMode ?? "strict";
    if (options?.allowedToolIds !== undefined) {
      this.#allowedToolIds = new Set(options.allowedToolIds);
    }
  }

  addRule(rule: PolicyRule): void {
    this.#rules.push(rule);
    this.#rules.sort((a, b) => a.priority - b.priority);
  }

  async evaluateCheckpoint(ctx: PolicyEvaluationContext): Promise<PolicyDecision> {
    await Promise.resolve();

    for (const rule of this.#rules) {
      if (rule.checkpoints.includes(ctx.checkpoint)) {
        const decision = rule.evaluate(ctx);
        if (decision !== null) {
          return decision;
        }
      }
    }

    switch (ctx.checkpoint) {
      case "ingress": {
        const text = DeterministicPolicyEngine.#extractText(ctx.payload);
        const scan = this.#guardrails.scanText(text, {
          detectPromptInjection: true,
          detectSecrets: true,
          redactPii: this.#piiRedactionMode !== "off",
        });
        if (scan.blocked) {
          return {
            effect: "deny",
            ruleId: "policy.ingress.prompt_injection",
            reason: scan.findings.map((finding) => finding.detail).join("; "),
          };
        }
        if (scan.redacted) {
          const sanitized = this.#guardrails.sanitizeValue(ctx.payload, {
            redactPii: this.#piiRedactionMode !== "off",
            detectSecrets: true,
          });
          return {
            effect: "redact",
            ruleId: "policy.ingress.dlp_redact",
            reason: "Sensitive PII or secret redacted at ingress.",
            redactedPayload: sanitized.value,
          };
        }
        return { effect: "allow", ruleId: "policy.ingress.allow", reason: "Ingress passed." };
      }

      case "retrieval": {
        const text = DeterministicPolicyEngine.#extractText(ctx.payload);
        const scan = this.#guardrails.scanText(text, {
          detectPromptInjection: true,
          detectSecrets: true,
          redactPii: false,
        });
        if (scan.blocked) {
          return {
            effect: "deny",
            ruleId: "policy.retrieval.indirect_injection",
            reason: "Retrieved document contains instruction-injection payload.",
          };
        }
        return { effect: "allow", ruleId: "policy.retrieval.allow", reason: "Retrieval allowed." };
      }

      case "tool_dispatch": {
        if (ctx.tool === undefined) {
          return {
            effect: "deny",
            ruleId: "policy.tool.missing_descriptor",
            reason: "Tool dispatch requires a ToolDescriptor.",
          };
        }
        if (this.#allowedToolIds !== undefined && !this.#allowedToolIds.has(ctx.tool.id)) {
          return {
            effect: "deny",
            ruleId: "policy.tool.not_allowlisted",
            reason: `Tool "${ctx.tool.id}" is not in the Control Plane allowlist.`,
          };
        }
        const argFindings = this.#guardrails.validateJsonSchema(ctx.payload, ctx.tool.inputSchema);
        if (argFindings.length > 0) {
          return {
            effect: "deny",
            ruleId: "policy.tool.invalid_arguments",
            reason: argFindings.map((finding) => finding.detail).join("; "),
          };
        }
        if (
          this.#humanApprovalTriggers.has(ctx.tool.sideEffectClass) ||
          this.#humanApprovalTriggers.has(ctx.tool.id)
        ) {
          return {
            effect: "require_approval",
            ruleId: "policy.tool.hitl_gate",
            reason: `Tool "${ctx.tool.id}" (${ctx.tool.sideEffectClass}) requires human approval.`,
          };
        }
        return {
          effect: "allow",
          ruleId: "policy.tool.allow",
          reason: `Tool "${ctx.tool.id}" authorized.`,
        };
      }

      case "egress": {
        const sanitized = this.#guardrails.sanitizeValue(ctx.payload, {
          redactPii: this.#piiRedactionMode !== "off",
          detectSecrets: true,
        });
        if (sanitized.redacted) {
          return {
            effect: "redact",
            ruleId: "policy.egress.dlp_redact",
            reason: "Redacted secrets or PII from egress response.",
            redactedPayload: sanitized.value,
          };
        }
        return { effect: "allow", ruleId: "policy.egress.allow", reason: "Egress passed." };
      }

      case "memory_write": {
        const text = DeterministicPolicyEngine.#extractText(ctx.payload);
        const scan = this.#guardrails.scanText(text, {
          detectPromptInjection: true,
          detectSecrets: true,
          redactPii: this.#piiRedactionMode === "strict",
        });
        if (scan.blocked) {
          return {
            effect: "deny",
            ruleId: "policy.memory.poisoning_blocked",
            reason: "Blocked suspected instruction-injection payload from persistent memory.",
          };
        }
        if (scan.redacted) {
          return {
            effect: "redact",
            ruleId: "policy.memory.dlp_redact",
            reason: "Redacted sensitive data prior to memory commit.",
            redactedPayload: scan.sanitizedText,
          };
        }
        return {
          effect: "allow",
          ruleId: "policy.memory.allow",
          reason: "Memory write authorized.",
        };
      }
    }
  }

  static #extractText(payload: unknown): string {
    if (typeof payload === "string") {
      return payload;
    }
    try {
      const serialized = JSON.stringify(payload);
      return typeof serialized === "string" ? serialized : "";
    } catch {
      return "";
    }
  }
}
