import { performance } from "node:perf_hooks";

import { ContentGuardrailPipeline } from "../../security-compliance/index.js";

import type {
  ToolDescriptor,
  ToolErrorCategory,
  ToolExecutionResult,
} from "../../contracts/index.js";
import type { SecretBroker } from "../../control-plane/index.js";
import type { ToolExecutionAdapter } from "../adapters/tool_execution_adapter.js";

export class ToolBroker {
  readonly #descriptors = new Map<string, ToolDescriptor>();
  readonly #toolAdapterKind = new Map<string, ToolExecutionAdapter["kind"]>();
  readonly #toolSecretNames = new Map<string, string>();
  readonly #adapters = new Map<ToolExecutionAdapter["kind"], ToolExecutionAdapter>();
  readonly #guardrails: ContentGuardrailPipeline;
  readonly #secretBroker?: SecretBroker;

  constructor(options?: {
    readonly secretBroker?: SecretBroker;
    readonly guardrails?: ContentGuardrailPipeline;
  }) {
    if (options?.secretBroker !== undefined) {
      this.#secretBroker = options.secretBroker;
    }
    this.#guardrails = options?.guardrails ?? new ContentGuardrailPipeline();
  }

  registerAdapter(adapter: ToolExecutionAdapter): void {
    this.#adapters.set(adapter.kind, adapter);
  }

  registerTool(
    descriptor: ToolDescriptor,
    adapterKind: ToolExecutionAdapter["kind"],
    options?: { readonly secretName?: string },
  ): void {
    this.#descriptors.set(descriptor.id, descriptor);
    this.#toolAdapterKind.set(descriptor.id, adapterKind);
    if (options?.secretName !== undefined) {
      this.#toolSecretNames.set(descriptor.id, options.secretName);
    }
  }

  getTool(toolId: string): ToolDescriptor | undefined {
    return this.#descriptors.get(toolId);
  }

  listTools(): readonly ToolDescriptor[] {
    return [...this.#descriptors.values()];
  }

  async invoke(input: {
    readonly runId: string;
    readonly tenantId: string;
    readonly actorNhi: string;
    readonly subjectUserId?: string;
    readonly callId: string;
    readonly toolId: string;
    readonly arguments: Readonly<Record<string, unknown>>;
    readonly idempotencyKey?: string;
    readonly signal?: AbortSignal;
  }): Promise<ToolExecutionResult> {
    const startMs = performance.now();
    const descriptor = this.#descriptors.get(input.toolId);
    const adapterKind = this.#toolAdapterKind.get(input.toolId);
    if (descriptor === undefined || adapterKind === undefined) {
      return {
        ok: false,
        toolId: input.toolId,
        callId: input.callId,
        error: {
          category: "FATAL_BUSINESS_ERROR",
          message: `Tool "${input.toolId}" is not registered.`,
          retryable: false,
        },
        durationMs: performance.now() - startMs,
      };
    }

    const schemaFindings = this.#guardrails.validateJsonSchema(
      input.arguments,
      descriptor.inputSchema,
    );
    if (schemaFindings.length > 0) {
      return {
        ok: false,
        toolId: input.toolId,
        callId: input.callId,
        error: {
          category: "INVALID_ARGUMENTS",
          message: schemaFindings.map((finding) => finding.detail).join("; "),
          retryable: false,
        },
        durationMs: performance.now() - startMs,
      };
    }

    const adapter = this.#adapters.get(adapterKind);
    if (adapter === undefined) {
      return {
        ok: false,
        toolId: input.toolId,
        callId: input.callId,
        error: {
          category: "FATAL_BUSINESS_ERROR",
          message: `No execution adapter registered for kind "${adapterKind}".`,
          retryable: false,
        },
        durationMs: performance.now() - startMs,
      };
    }

    let credential: string | undefined;
    const secretName = this.#toolSecretNames.get(input.toolId);
    if (secretName !== undefined && this.#secretBroker !== undefined) {
      if (descriptor.authMode === "per-user-oauth" && input.subjectUserId !== undefined) {
        const lease = this.#secretBroker.exchangeUserOAuthToken({
          serverName: secretName,
          actorNhi: input.actorNhi,
          subjectUserId: input.subjectUserId,
          requestedScopes: [descriptor.sideEffectClass],
        });
        if (!lease.ok) {
          return {
            ok: false,
            toolId: input.toolId,
            callId: input.callId,
            error: {
              category: "PERMISSION_DENIED",
              message: lease.error.message,
              retryable: false,
            },
            durationMs: performance.now() - startMs,
          };
        }
        credential = lease.value.value;
      } else {
        const lease = this.#secretBroker.acquireWorkloadLease({
          secretName,
          actorNhi: input.actorNhi,
          scopes: [descriptor.sideEffectClass],
        });
        if (!lease.ok) {
          return {
            ok: false,
            toolId: input.toolId,
            callId: input.callId,
            error: {
              category: "PERMISSION_DENIED",
              message: lease.error.message,
              retryable: false,
            },
            durationMs: performance.now() - startMs,
          };
        }
        credential = lease.value.value;
      }
      this.#guardrails.registerDynamicSecret(credential);
    }

    const timeoutController = new AbortController();
    const timer = setTimeout(() => {
      timeoutController.abort();
    }, descriptor.timeoutMs);

    const onParentAbort = (): void => {
      timeoutController.abort();
    };
    if (input.signal !== undefined) {
      if (input.signal.aborted) {
        timeoutController.abort();
      } else {
        input.signal.addEventListener("abort", onParentAbort, { once: true });
      }
    }

    try {
      const rawOutput = await adapter.execute({
        runId: input.runId,
        tenantId: input.tenantId,
        actorNhi: input.actorNhi,
        ...(input.subjectUserId !== undefined ? { subjectUserId: input.subjectUserId } : {}),
        callId: input.callId,
        ...(input.idempotencyKey !== undefined ? { idempotencyKey: input.idempotencyKey } : {}),
        tool: descriptor,
        arguments: input.arguments,
        ...(credential !== undefined ? { credential } : {}),
        signal: timeoutController.signal,
      });

      const scrubbedOutput = this.#scrubSecrets(rawOutput);
      return {
        ok: true,
        toolId: input.toolId,
        callId: input.callId,
        ...(input.idempotencyKey !== undefined ? { idempotencyKey: input.idempotencyKey } : {}),
        output: scrubbedOutput,
        durationMs: performance.now() - startMs,
      };
    } catch (error) {
      const category = ToolBroker.#classifyError(error);
      const rawMsg = error instanceof Error ? error.message : String(error);
      const safeMsg =
        this.#secretBroker === undefined ? rawMsg : this.#secretBroker.scrubSecrets(rawMsg);
      return {
        ok: false,
        toolId: input.toolId,
        callId: input.callId,
        ...(input.idempotencyKey !== undefined ? { idempotencyKey: input.idempotencyKey } : {}),
        error: {
          category,
          message: safeMsg,
          retryable: category === "RETRYABLE_TRANSIENT" || category === "RATE_LIMITED",
        },
        durationMs: performance.now() - startMs,
      };
    } finally {
      clearTimeout(timer);
      if (input.signal !== undefined) {
        input.signal.removeEventListener("abort", onParentAbort);
      }
    }
  }

  #scrubSecrets(value: unknown): unknown {
    const sanitized = this.#guardrails.sanitizeValue(value, {
      redactPii: false,
      detectSecrets: true,
    });
    if (this.#secretBroker === undefined) {
      return sanitized.value;
    }
    if (typeof sanitized.value === "string") {
      return this.#secretBroker.scrubSecrets(sanitized.value);
    }
    if (typeof sanitized.value === "object" && sanitized.value !== null) {
      const serialized = this.#secretBroker.scrubSecrets(JSON.stringify(sanitized.value));
      return JSON.parse(serialized);
    }
    return sanitized.value;
  }

  static #classifyError(error: unknown): ToolErrorCategory {
    if (typeof error === "object" && error !== null) {
      if ("category" in error && typeof error.category === "string") {
        const cat = error.category;
        if (
          cat === "RETRYABLE_TRANSIENT" ||
          cat === "INVALID_ARGUMENTS" ||
          cat === "PERMISSION_DENIED" ||
          cat === "RATE_LIMITED" ||
          cat === "FATAL_BUSINESS_ERROR"
        ) {
          return cat;
        }
      }
      if ("httpStatus" in error && typeof error.httpStatus === "number") {
        if (error.httpStatus === 429) {
          return "RATE_LIMITED";
        }
        if (error.httpStatus === 401 || error.httpStatus === 403) {
          return "PERMISSION_DENIED";
        }
        if (error.httpStatus === 400 || error.httpStatus === 422) {
          return "INVALID_ARGUMENTS";
        }
        if (error.httpStatus >= 500) {
          return "RETRYABLE_TRANSIENT";
        }
      }
    }
    if (error instanceof Error && /timeout|abort|econnreset|unavailable/i.test(error.message)) {
      return "RETRYABLE_TRANSIENT";
    }
    return "FATAL_BUSINESS_ERROR";
  }
}
