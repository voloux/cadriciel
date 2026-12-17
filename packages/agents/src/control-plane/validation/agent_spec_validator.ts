import { AgentSpecYamlParser, createAgentError, err, ok } from "../../contracts/index.js";

import type {
  AgentArchetype,
  AgentPlatformError,
  AgentSpecManifest,
  Result,
} from "../../contracts/index.js";
import type { ValidationIssue } from "../types/validation_issue.js";
import type { ValidationReport } from "../types/validation_report.js";

export class AgentSpecValidator {
  static readonly VALID_ARCHETYPES: ReadonlySet<string> = new Set<AgentArchetype>([
    "reactive-assistant",
    "deterministic-workflow",
    "plan-and-execute",
    "autonomous-execution",
    "realtime-multimodal",
    "multi-agent-coordinator",
  ]);

  static readonly DIGEST_REF_PATTERN = /^.+@sha256:[a-f0-9]{6,64}(?:\.\.\.)?$/i;
  static readonly HEX_DIGEST_PATTERN = /^[a-f0-9]{6,64}(?:\.\.\.)?$/i;
  static readonly SEMVER_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

  static parseAndValidate(
    source: string,
    options?: { readonly environment?: "dev" | "staging" | "prod" },
  ): Result<AgentSpecManifest, AgentPlatformError> {
    const parsed = AgentSpecYamlParser.parse(source);
    if (!parsed.ok) {
      return err(parsed.error);
    }
    const report = AgentSpecValidator.validateObject(parsed.value, options);
    if (!report.valid) {
      const errorMessages = report.issues
        .filter((issue) => issue.severity === "error")
        .map((issue) => `${issue.path}: ${issue.message}`)
        .join("; ");
      return err(
        createAgentError("VALIDATION_ERROR", `AgentSpec validation failed: ${errorMessages}`, {
          details: { issues: report.issues },
        }),
      );
    }
    return ok(AgentSpecValidator.#coerceManifest(parsed.value));
  }

  static validateObject(
    raw: Readonly<Record<string, unknown>>,
    options?: { readonly environment?: "dev" | "staging" | "prod" },
  ): ValidationReport {
    const issues: ValidationIssue[] = [];
    const env = options?.environment ?? "prod";

    if (raw["apiVersion"] !== "agentplatform.io/v1") {
      issues.push({
        path: "apiVersion",
        code: "INVALID_API_VERSION",
        message: 'apiVersion must be "agentplatform.io/v1".',
        severity: "error",
      });
    }
    if (raw["kind"] !== "AgentSpec") {
      issues.push({
        path: "kind",
        code: "INVALID_KIND",
        message: 'kind must be "AgentSpec".',
        severity: "error",
      });
    }

    const metadata = AgentSpecValidator.#asRecord(raw["metadata"]);
    if (metadata === null) {
      issues.push({
        path: "metadata",
        code: "MISSING_METADATA",
        message: "metadata block is required.",
        severity: "error",
      });
    } else {
      const name = metadata["name"];
      const version = metadata["version"];
      const owner = metadata["owner"];
      const costCenter = metadata["costCenter"];
      if (typeof name !== "string" || name.trim().length === 0) {
        issues.push({
          path: "metadata.name",
          code: "MISSING_NAME",
          message: "metadata.name must be a non-empty string.",
          severity: "error",
        });
      }
      if (typeof version !== "string" || !AgentSpecValidator.SEMVER_PATTERN.test(version)) {
        issues.push({
          path: "metadata.version",
          code: "INVALID_SEMVER",
          message: "metadata.version must be a valid semver string (e.g. 1.0.0).",
          severity: "error",
        });
      }
      if (typeof owner !== "string" || owner.trim().length === 0) {
        issues.push({
          path: "metadata.owner",
          code: "MISSING_OWNER",
          message: "metadata.owner is required for compliance accountability.",
          severity: "error",
        });
      }
      if (typeof costCenter !== "string" || costCenter.trim().length === 0) {
        issues.push({
          path: "metadata.costCenter",
          code: "MISSING_COST_CENTER",
          message: "metadata.costCenter is required for FinOps attribution.",
          severity: "error",
        });
      }
      const compliance = AgentSpecValidator.#asRecord(metadata["compliance"]);
      if (compliance === null) {
        issues.push({
          path: "metadata.compliance",
          code: "MISSING_COMPLIANCE",
          message: "metadata.compliance is required.",
          severity: "error",
        });
      } else {
        const tier = compliance["euAiActRiskTier"];
        if (tier === "prohibited") {
          issues.push({
            path: "metadata.compliance.euAiActRiskTier",
            code: "PROHIBITED_AI_PRACTICE",
            message: "Prohibited EU AI Act practices are rejected outright.",
            severity: "error",
          });
        } else if (tier !== "minimal" && tier !== "limited" && tier !== "high-risk") {
          issues.push({
            path: "metadata.compliance.euAiActRiskTier",
            code: "INVALID_RISK_TIER",
            message: 'euAiActRiskTier must be "minimal", "limited", or "high-risk".',
            severity: "error",
          });
        }
      }
    }

    const spec = AgentSpecValidator.#asRecord(raw["spec"]);
    if (spec === null) {
      issues.push({
        path: "spec",
        code: "MISSING_SPEC",
        message: "spec block is required.",
        severity: "error",
      });
      return { valid: false, issues };
    }

    const archetype = spec["archetype"];
    if (typeof archetype !== "string" || !AgentSpecValidator.VALID_ARCHETYPES.has(archetype)) {
      issues.push({
        path: "spec.archetype",
        code: "INVALID_ARCHETYPE",
        message: "spec.archetype must be one of the six canonical archetypes.",
        severity: "error",
      });
    }

    const runtime = AgentSpecValidator.#asRecord(spec["runtime"]);
    if (runtime === null) {
      issues.push({
        path: "spec.runtime",
        code: "MISSING_RUNTIME",
        message: "spec.runtime block is required.",
        severity: "error",
      });
    } else {
      const maxSteps = runtime["maxSteps"];
      const maxCostUsd = runtime["maxCostUsd"];
      const maxWallClockSeconds = runtime["maxWallClockSeconds"];
      if (typeof maxSteps !== "number" || maxSteps <= 0) {
        issues.push({
          path: "spec.runtime.maxSteps",
          code: "INVALID_MAX_STEPS",
          message: "maxSteps must be a positive number.",
          severity: "error",
        });
      }
      if (typeof maxCostUsd !== "number" || maxCostUsd <= 0) {
        issues.push({
          path: "spec.runtime.maxCostUsd",
          code: "INVALID_MAX_COST",
          message: "maxCostUsd must be a positive number.",
          severity: "error",
        });
      }
      if (typeof maxWallClockSeconds !== "number" || maxWallClockSeconds <= 0) {
        issues.push({
          path: "spec.runtime.maxWallClockSeconds",
          code: "INVALID_WALL_CLOCK",
          message: "maxWallClockSeconds must be a positive number.",
          severity: "error",
        });
      }
    }

    const modelPolicy = AgentSpecValidator.#asRecord(spec["modelPolicy"]);
    if (
      modelPolicy === null ||
      typeof modelPolicy["capabilityProfile"] !== "string" ||
      modelPolicy["capabilityProfile"].trim().length === 0
    ) {
      issues.push({
        path: "spec.modelPolicy.capabilityProfile",
        code: "MISSING_CAPABILITY_PROFILE",
        message: "spec.modelPolicy.capabilityProfile is required.",
        severity: "error",
      });
    }

    const instructions = AgentSpecValidator.#asRecord(spec["instructions"]);
    if (instructions === null || typeof instructions["systemPromptRef"] !== "string") {
      issues.push({
        path: "spec.instructions.systemPromptRef",
        code: "MISSING_PROMPT_REF",
        message: "spec.instructions.systemPromptRef is required.",
        severity: "error",
      });
    } else {
      AgentSpecValidator.#checkDigestRef(
        instructions["systemPromptRef"],
        "spec.instructions.systemPromptRef",
        env,
        issues,
      );
    }

    const memory = AgentSpecValidator.#asRecord(spec["memory"]);
    const procedural = memory === null ? null : AgentSpecValidator.#asRecord(memory["procedural"]);
    if (procedural !== null) {
      if (procedural["readOnlyAtRuntime"] !== true) {
        issues.push({
          path: "spec.memory.procedural.readOnlyAtRuntime",
          code: "PROCEDURAL_MUTATION_FORBIDDEN",
          message: "Procedural memory must be readOnlyAtRuntime: true.",
          severity: "error",
        });
      }
      if (typeof procedural["versionRef"] === "string") {
        AgentSpecValidator.#checkDigestRef(
          procedural["versionRef"],
          "spec.memory.procedural.versionRef",
          env,
          issues,
        );
      }
    }

    const tools = AgentSpecValidator.#asRecord(spec["tools"]);
    if (tools !== null) {
      const customTools = tools["custom"];
      if (Array.isArray(customTools)) {
        for (let idx = 0; idx < customTools.length; idx += 1) {
          const toolRec = AgentSpecValidator.#asRecord(customTools[idx]);
          if (toolRec === null) {
            continue;
          }
          const sideEffect = toolRec["sideEffectClass"];
          if (
            archetype === "reactive-assistant" &&
            runtime?.["executionPath"] === "fast-path" &&
            (sideEffect === "write" || sideEffect === "destructive")
          ) {
            issues.push({
              path: `spec.tools.custom[${idx}]`,
              code: "FAST_PATH_SIDE_EFFECT_FORBIDDEN",
              message: "Reactive assistant on fast-path cannot bind write or destructive tools.",
              severity: "error",
            });
          }
        }
      }

      const mcpServers = tools["mcpServers"];
      if (Array.isArray(mcpServers)) {
        for (let idx = 0; idx < mcpServers.length; idx += 1) {
          const srv = AgentSpecValidator.#asRecord(mcpServers[idx]);
          if (srv === null) {
            continue;
          }
          const pinned = srv["pinnedSchemaSha256"];
          if (typeof pinned !== "string" || !AgentSpecValidator.HEX_DIGEST_PATTERN.test(pinned)) {
            issues.push({
              path: `spec.tools.mcpServers[${idx}].pinnedSchemaSha256`,
              code: "UNPINNED_MCP_SERVER",
              message: "Every MCP server must declare a valid pinnedSchemaSha256 digest.",
              severity: "error",
            });
          }
        }
      }
    }

    const skills = AgentSpecValidator.#asRecord(spec["skills"]);
    if (skills !== null && Array.isArray(skills["registryRefs"])) {
      const refs: readonly unknown[] = skills["registryRefs"];
      for (let idx = 0; idx < refs.length; idx += 1) {
        const skillRef = refs[idx];
        if (typeof skillRef === "string") {
          AgentSpecValidator.#checkDigestRef(
            skillRef,
            `spec.skills.registryRefs[${idx}]`,
            env,
            issues,
          );
        }
      }
    }

    const governance = AgentSpecValidator.#asRecord(spec["governance"]);
    if (governance === null) {
      issues.push({
        path: "spec.governance",
        code: "MISSING_GOVERNANCE",
        message: "spec.governance is required.",
        severity: "error",
      });
    } else {
      const nhi = governance["nhiIdentity"];
      if (typeof nhi !== "string" || (!nhi.startsWith("spiffe://") && !nhi.startsWith("oidc://"))) {
        issues.push({
          path: "spec.governance.nhiIdentity",
          code: "INVALID_NHI_IDENTITY",
          message: "spec.governance.nhiIdentity must be a spiffe:// or oidc:// URI.",
          severity: "error",
        });
      }
      if (typeof governance["policyBundleRef"] === "string") {
        AgentSpecValidator.#checkDigestRef(
          governance["policyBundleRef"],
          "spec.governance.policyBundleRef",
          env,
          issues,
        );
      }
    }

    const sandbox = AgentSpecValidator.#asRecord(spec["sandbox"]);
    if (
      sandbox?.["enabled"] === true &&
      env === "prod" &&
      sandbox["computeIsolation"] === "shared-container"
    ) {
      issues.push({
        path: "spec.sandbox.computeIsolation",
        code: "SHARED_CONTAINER_FORBIDDEN_IN_PROD",
        message:
          "Shared-kernel containers are forbidden for untrusted agent execution in production.",
        severity: "error",
      });
    }

    return { valid: !issues.some((issue) => issue.severity === "error"), issues };
  }

  static exportJsonSchema(): Readonly<Record<string, unknown>> {
    return {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      $id: "https://agentplatform.io/schemas/agent-spec-v1.json",
      title: "AgentSpecManifest",
      type: "object",
      required: ["apiVersion", "kind", "metadata", "spec"],
      properties: {
        apiVersion: { const: "agentplatform.io/v1" },
        kind: { const: "AgentSpec" },
        metadata: {
          type: "object",
          required: ["name", "version", "owner", "costCenter", "compliance"],
          properties: {
            name: { type: "string", minLength: 1 },
            version: { type: "string", pattern: "^\\d+\\.\\d+\\.\\d+" },
            owner: { type: "string", minLength: 1 },
            costCenter: { type: "string", minLength: 1 },
            compliance: {
              type: "object",
              required: [
                "euAiActRiskTier",
                "disclosureRequired",
                "c2paMarkingEnabled",
                "dataResidencyRegions",
                "zdrProvidersOnly",
              ],
              properties: {
                euAiActRiskTier: { enum: ["minimal", "limited", "high-risk"] },
                disclosureRequired: { type: "boolean" },
                c2paMarkingEnabled: { type: "boolean" },
                dataResidencyRegions: { type: "array", items: { type: "string" } },
                zdrProvidersOnly: { type: "boolean" },
              },
            },
          },
        },
        spec: {
          type: "object",
          required: ["archetype", "runtime", "modelPolicy", "instructions", "governance"],
          properties: {
            archetype: {
              enum: [
                "reactive-assistant",
                "deterministic-workflow",
                "plan-and-execute",
                "autonomous-execution",
                "realtime-multimodal",
                "multi-agent-coordinator",
              ],
            },
            runtime: {
              type: "object",
              required: ["executionPath", "maxSteps", "maxWallClockSeconds", "maxCostUsd"],
            },
            modelPolicy: { type: "object", required: ["capabilityProfile"] },
            instructions: { type: "object", required: ["systemPromptRef"] },
            governance: {
              type: "object",
              required: [
                "nhiIdentity",
                "policyBundleRef",
                "humanApprovalRequiredFor",
                "piiRedactionMode",
                "auditRetentionDays",
              ],
            },
          },
        },
      },
    };
  }

  static #checkDigestRef(
    ref: string,
    path: string,
    env: "dev" | "staging" | "prod",
    issues: ValidationIssue[],
  ): void {
    if (ref.endsWith(":latest") || ref.endsWith("@latest")) {
      issues.push({
        path,
        code: "MUTABLE_LATEST_TAG_FORBIDDEN",
        message: `Mutable "latest" tag is disallowed on "${ref}". Pin an immutable @sha256: digest.`,
        severity: env === "prod" ? "error" : "warning",
      });
      return;
    }
    if (env === "prod" && !AgentSpecValidator.DIGEST_REF_PATTERN.test(ref)) {
      issues.push({
        path,
        code: "UNPINNED_ARTIFACT_DIGEST",
        message: `Production artifact ref "${ref}" must include an @sha256:<digest> pin.`,
        severity: "error",
      });
    }
  }

  static #asRecord(value: unknown): Readonly<Record<string, unknown>> | null {
    if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      return { ...value };
    }
    return null;
  }

  static #isManifest(value: unknown): value is AgentSpecManifest {
    return (
      typeof value === "object" &&
      value !== null &&
      "apiVersion" in value &&
      value.apiVersion === "agentplatform.io/v1" &&
      "kind" in value &&
      value.kind === "AgentSpec"
    );
  }

  static #coerceManifest(raw: Readonly<Record<string, unknown>>): AgentSpecManifest {
    const cloned: unknown = structuredClone(raw);
    if (!AgentSpecValidator.#isManifest(cloned)) {
      throw new Error("Validated manifest failed structural guard.");
    }
    return cloned;
  }
}
