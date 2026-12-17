import { performance } from "node:perf_hooks";

import { DataResidencyGuard } from "../../security-compliance/index.js";
import { CapabilityProfileRegistry } from "../registry/capability_profile_registry.js";
import { ProviderHealthTracker } from "../routing/provider_health_tracker.js";

import type {
  CanonicalContentPart,
  CanonicalMessage,
  EmbeddingBatch,
  InferenceChunk,
  InferenceRequest,
  ModelGateway,
  TokenUsage,
} from "../../contracts/index.js";
import type { ModelProviderAdapter } from "../adapters/model_provider_adapter.js";
import type { FailoverEvent } from "../types/failover_event.js";
import type { ProviderEndpoint } from "../types/provider_endpoint.js";

export class NormalizedModelGateway implements ModelGateway {
  readonly #profiles: CapabilityProfileRegistry;
  readonly #adapters = new Map<string, ModelProviderAdapter>();
  readonly #health: ProviderHealthTracker;
  readonly #stickyAffinity = new Map<string, string>();
  readonly #tenantSpendUsd = new Map<string, number>();
  readonly #tenantLimitsUsd = new Map<string, number>();
  readonly #onFailover?: (event: FailoverEvent) => void;
  readonly #onUsage?: (record: {
    readonly runId: string;
    readonly tenantId: string;
    readonly endpointId: string;
    readonly snapshotId: string;
    readonly usage: TokenUsage;
  }) => void;

  constructor(options?: {
    readonly profiles?: CapabilityProfileRegistry;
    readonly healthTracker?: ProviderHealthTracker;
    readonly onFailover?: (event: FailoverEvent) => void;
    readonly onUsage?: (record: {
      readonly runId: string;
      readonly tenantId: string;
      readonly endpointId: string;
      readonly snapshotId: string;
      readonly usage: TokenUsage;
    }) => void;
  }) {
    this.#profiles = options?.profiles ?? new CapabilityProfileRegistry();
    this.#health = options?.healthTracker ?? new ProviderHealthTracker();
    if (options?.onFailover !== undefined) {
      this.#onFailover = options.onFailover;
    }
    if (options?.onUsage !== undefined) {
      this.#onUsage = options.onUsage;
    }
  }

  get profiles(): CapabilityProfileRegistry {
    return this.#profiles;
  }

  get healthTracker(): ProviderHealthTracker {
    return this.#health;
  }

  registerAdapter(adapter: ModelProviderAdapter): void {
    this.#adapters.set(adapter.providerId, adapter);
  }

  setTenantBudgetLimit(tenantId: string, maxUsd: number): void {
    this.#tenantLimitsUsd.set(tenantId, maxUsd);
  }

  getTenantSpendUsd(tenantId: string): number {
    return this.#tenantSpendUsd.get(tenantId) ?? 0;
  }

  async *invoke(req: InferenceRequest, signal: AbortSignal): AsyncIterable<InferenceChunk> {
    if (req.maxCostRemainingUsd <= 0) {
      yield {
        type: "error",
        errorCode: "BUDGET_EXCEEDED",
        errorMessage: `Run "${req.runId}" has exhausted maxCostRemainingUsd (${req.maxCostRemainingUsd}).`,
      };
      return;
    }

    const tenantLimit = this.#tenantLimitsUsd.get(req.tenantId);
    const tenantSpent = this.#tenantSpendUsd.get(req.tenantId) ?? 0;
    if (tenantLimit !== undefined && tenantSpent >= tenantLimit) {
      yield {
        type: "error",
        errorCode: "BUDGET_EXCEEDED",
        errorMessage: `Tenant "${req.tenantId}" exceeded budget cap ($${tenantLimit.toFixed(4)}).`,
      };
      return;
    }

    const candidates = this.#selectCandidateEndpoints(req);
    if (candidates.length === 0) {
      yield {
        type: "error",
        errorCode: "DATA_RESIDENCY_VIOLATION",
        errorMessage: `No healthy compliant provider endpoints available for profile "${req.capabilityProfile}".`,
      };
      return;
    }

    yield* this.#tryInvokeCandidate(candidates, 0, req, signal, tenantLimit, null, 0);
  }

  async *#tryInvokeCandidate(
    candidates: readonly ProviderEndpoint[],
    index: number,
    req: InferenceRequest,
    signal: AbortSignal,
    tenantLimit: number | undefined,
    previousEndpoint: ProviderEndpoint | null,
    failureStartMs: number,
  ): AsyncIterable<InferenceChunk> {
    const endpoint = candidates[index];
    if (endpoint === undefined) {
      yield {
        type: "error",
        errorCode: "RETRYABLE_TRANSIENT",
        errorMessage: `All candidate endpoints failed for capability profile "${req.capabilityProfile}".`,
      };
      return;
    }

    const adapter = this.#adapters.get(endpoint.providerId);
    if (adapter === undefined) {
      yield* this.#tryInvokeCandidate(
        candidates,
        index + 1,
        req,
        signal,
        tenantLimit,
        previousEndpoint,
        failureStartMs,
      );
      return;
    }

    const { preparedRequest, strippedSignatures, strippedExtensions } =
      NormalizedModelGateway.#prepareForEndpoint(req, endpoint, previousEndpoint !== null);

    if (previousEndpoint !== null) {
      const failoverEvent: FailoverEvent = {
        runId: req.runId,
        fromEndpointId: previousEndpoint.endpointId,
        toEndpointId: endpoint.endpointId,
        fromProviderFamily: previousEndpoint.modelFamily,
        toProviderFamily: endpoint.modelFamily,
        reason: "Automatic circuit-breaker failover",
        strippedThinkingSignatures: strippedSignatures,
        strippedExtensions,
        elapsedMs: Math.max(0, performance.now() - failureStartMs),
      };
      this.#onFailover?.(failoverEvent);
    }

    const callStartMs = performance.now();
    let firstTokenMs: number | null = null;
    let tokenCount = 0;

    try {
      for await (const chunk of adapter.invokeStream(endpoint, preparedRequest, signal)) {
        firstTokenMs ??= performance.now() - callStartMs;
        if (chunk.type === "text_delta" || chunk.type === "thinking_delta") {
          tokenCount += 1;
        }
        if (chunk.type === "usage" && chunk.usage !== undefined) {
          const costUsd = NormalizedModelGateway.#computeCostUsd(chunk.usage, endpoint);
          const enrichedUsage: TokenUsage = { ...chunk.usage, costUsd };
          const newTenantSpend = (this.#tenantSpendUsd.get(req.tenantId) ?? 0) + costUsd;
          this.#tenantSpendUsd.set(req.tenantId, newTenantSpend);

          this.#onUsage?.({
            runId: req.runId,
            tenantId: req.tenantId,
            endpointId: endpoint.endpointId,
            snapshotId: endpoint.snapshotId,
            usage: enrichedUsage,
          });

          if (
            costUsd > req.maxCostRemainingUsd ||
            (tenantLimit !== undefined && newTenantSpend > tenantLimit)
          ) {
            yield { ...chunk, usage: enrichedUsage };
            yield {
              type: "error",
              errorCode: "BUDGET_EXCEEDED",
              errorMessage: `Turn cost ($${costUsd.toFixed(6)}) exceeded remaining budget.`,
            };
            return;
          }
          yield { ...chunk, usage: enrichedUsage };
          continue;
        }
        yield chunk;
      }

      const totalElapsed = performance.now() - callStartMs;
      const interTokenMs = tokenCount > 1 ? totalElapsed / tokenCount : totalElapsed;
      this.#health.recordSuccess(endpoint.endpointId, firstTokenMs ?? totalElapsed, interTokenMs);
      if (req.sessionAffinityKey !== undefined && endpoint.supportsPromptCaching) {
        this.#stickyAffinity.set(req.sessionAffinityKey, endpoint.endpointId);
      }
    } catch (error) {
      const httpStatus =
        typeof error === "object" &&
        error !== null &&
        "httpStatus" in error &&
        typeof error.httpStatus === "number"
          ? error.httpStatus
          : 503;
      this.#health.recordFailure(endpoint.endpointId, httpStatus);
      const nextFailureStart = previousEndpoint === null ? performance.now() : failureStartMs;
      yield* this.#tryInvokeCandidate(
        candidates,
        index + 1,
        req,
        signal,
        tenantLimit,
        endpoint,
        nextFailureStart,
      );
    }
  }

  async embed(profile: string, inputs: readonly string[]): Promise<EmbeddingBatch> {
    const endpoints = this.#profiles.getEndpoints(profile);
    const batch = await this.#tryEmbedCandidate(endpoints, 0, profile, inputs);
    return batch;
  }

  async #tryEmbedCandidate(
    endpoints: readonly ProviderEndpoint[],
    index: number,
    profile: string,
    inputs: readonly string[],
  ): Promise<EmbeddingBatch> {
    const endpoint = endpoints[index];
    if (endpoint === undefined) {
      throw new Error(`No healthy embedding endpoint registered for profile "${profile}".`);
    }
    const adapter = this.#adapters.get(endpoint.providerId);
    if (!this.#health.isAvailable(endpoint.endpointId) || adapter === undefined) {
      return this.#tryEmbedCandidate(endpoints, index + 1, profile, inputs);
    }
    try {
      const startMs = performance.now();
      const batch = await adapter.embed(endpoint, profile, inputs);
      this.#health.recordSuccess(endpoint.endpointId, performance.now() - startMs, 1);
      return batch;
    } catch {
      this.#health.recordFailure(endpoint.endpointId, 503);
      return this.#tryEmbedCandidate(endpoints, index + 1, profile, inputs);
    }
  }

  #selectCandidateEndpoints(req: InferenceRequest): readonly ProviderEndpoint[] {
    const profileNames = [req.capabilityProfile, ...(req.fallbackProfiles ?? [])];
    const policy = {
      allowedRegions: req.dataResidencyRegions ?? [],
      zdrProvidersOnly: req.zdrProvidersOnly ?? false,
    };

    const collected: ProviderEndpoint[] = [];
    const seen = new Set<string>();

    for (const profileName of profileNames) {
      const profileEndpoints = this.#profiles.getEndpoints(profileName);
      const compliant = profileEndpoints.filter((endpoint) => {
        if (seen.has(endpoint.endpointId)) {
          return false;
        }
        if (!this.#health.isAvailable(endpoint.endpointId)) {
          return false;
        }
        const check = DataResidencyGuard.validateEndpoint(
          {
            id: endpoint.endpointId,
            region: endpoint.region,
            zdrCertified: endpoint.zdrCertified,
            ...(endpoint.cmekSupported !== undefined
              ? { cmekSupported: endpoint.cmekSupported }
              : {}),
          },
          policy,
        );
        return check.ok;
      });

      const stickyId =
        req.sessionAffinityKey === undefined
          ? undefined
          : this.#stickyAffinity.get(req.sessionAffinityKey);

      compliant.sort((a, b) => {
        if (stickyId !== undefined) {
          if (a.endpointId === stickyId) {
            return -1;
          }
          if (b.endpointId === stickyId) {
            return 1;
          }
        }
        return this.#health.scoreEndpoint(a) - this.#health.scoreEndpoint(b);
      });

      for (const endpoint of compliant) {
        seen.add(endpoint.endpointId);
        collected.push(endpoint);
      }
    }
    return collected;
  }

  static #prepareForEndpoint(
    req: InferenceRequest,
    endpoint: ProviderEndpoint,
    isFailover: boolean,
  ): {
    readonly preparedRequest: InferenceRequest;
    readonly strippedSignatures: boolean;
    readonly strippedExtensions: readonly string[];
  } {
    let strippedSignatures = false;
    const sanitizedMessages: CanonicalMessage[] = req.messages.map((message) => {
      const nextParts: CanonicalContentPart[] = message.content.map((part) => {
        if (part.type !== "thinking") {
          return part;
        }
        const incompatibleFamily =
          part.providerFamily !== undefined && part.providerFamily !== endpoint.modelFamily;
        if (part.thinkingSignature !== undefined && (incompatibleFamily || isFailover)) {
          strippedSignatures = true;
          return { type: "thinking", summary: part.summary };
        }
        return part;
      });
      return { ...message, content: nextParts };
    });

    const strippedExtensions: string[] = [];
    let filteredExtensions: Record<string, unknown> | undefined;
    if (req.providerExtensions !== undefined) {
      const supportedSet = new Set(endpoint.supportedExtensions);
      const nextExt: Record<string, unknown> = {};
      for (const [key, val] of Object.entries(req.providerExtensions)) {
        if (supportedSet.has(key)) {
          nextExt[key] = val;
        } else {
          strippedExtensions.push(key);
        }
      }
      if (Object.keys(nextExt).length > 0) {
        filteredExtensions = nextExt;
      }
    }

    const preparedRequest: InferenceRequest = {
      runId: req.runId,
      tenantId: req.tenantId,
      ...(req.workspaceId !== undefined ? { workspaceId: req.workspaceId } : {}),
      ...(req.sessionAffinityKey !== undefined
        ? { sessionAffinityKey: req.sessionAffinityKey }
        : {}),
      capabilityProfile: req.capabilityProfile,
      ...(req.fallbackProfiles !== undefined ? { fallbackProfiles: req.fallbackProfiles } : {}),
      messages: sanitizedMessages,
      ...(req.tools !== undefined ? { tools: req.tools } : {}),
      ...(req.outputJsonSchema !== undefined ? { outputJsonSchema: req.outputJsonSchema } : {}),
      ...(req.reasoning !== undefined && endpoint.supportsReasoning
        ? { reasoning: req.reasoning }
        : {}),
      ...(req.promptCaching !== undefined ? { promptCaching: req.promptCaching } : {}),
      ...(req.dataResidencyRegions !== undefined
        ? { dataResidencyRegions: req.dataResidencyRegions }
        : {}),
      ...(req.zdrProvidersOnly !== undefined ? { zdrProvidersOnly: req.zdrProvidersOnly } : {}),
      maxCostRemainingUsd: req.maxCostRemainingUsd,
      ...(filteredExtensions !== undefined ? { providerExtensions: filteredExtensions } : {}),
    };

    return { preparedRequest, strippedSignatures, strippedExtensions };
  }

  static #computeCostUsd(usage: TokenUsage, endpoint: ProviderEndpoint): number {
    const pricing = endpoint.pricing;
    const raw =
      (usage.inputTokens / 1_000_000) * pricing.inputPerMillionUsd +
      (usage.cachedInputTokens / 1_000_000) * pricing.cachedInputPerMillionUsd +
      (usage.reasoningTokens / 1_000_000) * pricing.reasoningPerMillionUsd +
      (usage.audioTokens / 1_000_000) * pricing.audioPerMillionUsd +
      (usage.outputTokens / 1_000_000) * pricing.outputPerMillionUsd;
    return Number(raw.toFixed(8));
  }
}
