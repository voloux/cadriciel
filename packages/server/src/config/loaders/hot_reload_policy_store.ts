import type { HotReloadPolicies } from "../types/hot_reload_policies.js";

export class HotReloadPolicyStore {
  #current: HotReloadPolicies;
  readonly #listeners = new Set<(policies: HotReloadPolicies) => void>();

  constructor(initial?: Partial<HotReloadPolicies>) {
    this.#current = Object.freeze({
      rateLimitMultiplier: initial?.rateLimitMultiplier ?? 1,
      circuitBreakerThreshold: initial?.circuitBreakerThreshold ?? 5,
      defaultCacheTtlMs: initial?.defaultCacheTtlMs ?? 60_000,
      logSampleRate: initial?.logSampleRate ?? 0.1,
      featureFlags: Object.freeze({ ...initial?.featureFlags }),
    });
  }

  getSnapshot(): HotReloadPolicies {
    return this.#current;
  }

  applyAtomicUpdate(patch: Partial<HotReloadPolicies>): HotReloadPolicies {
    this.#current = Object.freeze({
      rateLimitMultiplier: patch.rateLimitMultiplier ?? this.#current.rateLimitMultiplier,
      circuitBreakerThreshold:
        patch.circuitBreakerThreshold ?? this.#current.circuitBreakerThreshold,
      defaultCacheTtlMs: patch.defaultCacheTtlMs ?? this.#current.defaultCacheTtlMs,
      logSampleRate: patch.logSampleRate ?? this.#current.logSampleRate,
      featureFlags: Object.freeze({ ...this.#current.featureFlags, ...patch.featureFlags }),
    });
    for (const listener of this.#listeners) {
      listener(this.#current);
    }
    return this.#current;
  }

  subscribe(listener: (policies: HotReloadPolicies) => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }
}
