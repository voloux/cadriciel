import { isPlatformFault } from "../../result-pipeline/index.js";
import { BoundedLruCache } from "./bounded_lru_cache.js";
import { SingleflightGroup } from "./singleflight_group.js";

import type { ClockPort } from "../../domain/index.js";
import type { AmbientContextStore, ExecutionContextFrame } from "../../execution-context/index.js";
import type { KeyValueCachePort } from "../../ports/index.js";
import type { RepositoryCachePolicy } from "../types/repository_cache_policy.js";

export class MultiTierCacheCoordinator {
  readonly #l1: BoundedLruCache;
  readonly #l2?: KeyValueCachePort;
  readonly #singleflight = new SingleflightGroup();
  readonly #ambientContext: AmbientContextStore;
  readonly #policy: RepositoryCachePolicy;
  readonly #randomProvider: () => number;
  readonly #l2FailureMode: "degrade" | "fail-closed";
  readonly #onL2Error?: (op: string, error: unknown) => void;
  readonly #shouldCache: (value: unknown) => boolean;
  readonly #negativeCacheTtlMs?: number;
  readonly #pendingRefreshes = new Set<Promise<void>>();
  readonly #activeLoads = new Map<string, Set<{ invalidated: boolean }>>();

  constructor(options: {
    readonly policy: RepositoryCachePolicy;
    readonly clock: ClockPort;
    readonly ambientContext: AmbientContextStore;
    readonly l2?: KeyValueCachePort;
    readonly randomProvider?: () => number;
    readonly l2FailureMode?: "degrade" | "fail-closed";
    readonly onL2Error?: (op: string, error: unknown) => void;
    readonly shouldCache?: (value: unknown) => boolean;
    readonly negativeCacheTtlMs?: number;
  }) {
    this.#policy = options.policy;
    this.#ambientContext = options.ambientContext;
    if (options.l2 !== undefined) {
      this.#l2 = options.l2;
    }
    this.#randomProvider = options.randomProvider ?? Math.random;
    this.#l2FailureMode = options.l2FailureMode ?? options.policy.l2FailureMode ?? "degrade";
    const onL2Error = options.onL2Error ?? options.policy.onL2Error;
    if (onL2Error !== undefined) {
      this.#onL2Error = onL2Error;
    }
    this.#shouldCache =
      options.shouldCache ??
      options.policy.shouldCache ??
      MultiTierCacheCoordinator.#defaultShouldCache;
    const negativeCacheTtlMs = options.negativeCacheTtlMs ?? options.policy.negativeCacheTtlMs;
    if (negativeCacheTtlMs !== undefined) {
      this.#negativeCacheTtlMs = negativeCacheTtlMs;
    }
    this.#l1 = new BoundedLruCache({
      clock: options.clock,
      ...(options.policy.l1MaxItems === undefined ? {} : { maxItems: options.policy.l1MaxItems }),
      ...(options.policy.l1MaxBytes === undefined ? {} : { maxBytes: options.policy.l1MaxBytes }),
      ...(options.policy.cloneOnRead === undefined
        ? {}
        : { cloneOnRead: options.policy.cloneOnRead }),
    });
  }

  get mode(): RepositoryCachePolicy["mode"] {
    return this.#policy.mode;
  }

  computeJitteredTtlMs(baseTtlMs = this.#policy.ttlMs): number {
    if (!Number.isFinite(baseTtlMs) || baseTtlMs <= 0) {
      return 0;
    }
    const rawJitter = this.#policy.ttlJitterPercent ?? 10;
    const jitterPct = Number.isNaN(rawJitter) ? 0 : Math.min(100, Math.max(0, rawJitter));
    if (jitterPct <= 0) {
      return Math.max(1, Math.round(baseTtlMs));
    }
    const rawSample = this.#randomProvider();
    const sample = Number.isFinite(rawSample) ? Math.min(1, Math.max(0, rawSample)) : 0.5;
    const spread = (jitterPct / 100) * baseTtlMs;
    const offset = (sample * 2 - 1) * spread;
    return Math.max(1, Math.round(baseTtlMs + offset));
  }

  async getOrLoad<TValue>(
    key: string,
    loader: () => Promise<TValue>,
    tags: readonly string[] = this.#policy.tags ?? [],
    options?: { readonly signal?: AbortSignal | undefined },
  ): Promise<TValue> {
    if (this.#policy.mode === "none") {
      return loader();
    }
    const activeTx = this.#ambientContext.getCurrent()?.activeTransaction ?? null;
    if (activeTx !== null) {
      return loader();
    }

    const l1Hit = this.#l1.get(key);
    if (l1Hit !== null) {
      if (l1Hit.stale) {
        this.#scheduleBackgroundRefresh(key, loader, tags);
      }
      MultiTierCacheCoordinator.#assertFromLoader(loader, l1Hit.value);
      return l1Hit.value;
    }

    return this.#singleflight.execute(
      key,
      async () => {
        const l1Recheck = this.#l1.get(key);
        if (l1Recheck !== null && !l1Recheck.stale) {
          MultiTierCacheCoordinator.#assertFromLoader(loader, l1Recheck.value);
          return l1Recheck.value;
        }

        const loadToken = this.#beginLoad(key);
        try {
          if (this.#l2 !== undefined) {
            const l2Hit = await this.#safeL2Get<TValue>(key);
            if (l2Hit !== null) {
              if (!loadToken.invalidated) {
                this.#writeL1IfCacheable(key, l2Hit, tags);
              }
              return l2Hit;
            }
          }

          const loaded = await loader();
          if (!loadToken.invalidated) {
            await this.#writeIfCacheable(key, loaded, tags);
          }
          return loaded;
        } finally {
          this.#endLoad(key, loadToken);
        }
      },
      options,
    );
  }

  async writeThrough(
    key: string,
    value: unknown,
    tags: readonly string[] = this.#policy.tags ?? [],
  ): Promise<void> {
    if (this.#policy.mode === "none") {
      return;
    }
    const activeTx = this.#ambientContext.getCurrent()?.activeTransaction ?? null;
    if (activeTx !== null) {
      activeTx.onCommit(async () => {
        this.#invalidateInFlightKey(key);
        await this.#writeIfCacheable(key, value, tags);
      });
      return;
    }
    this.#invalidateInFlightKey(key);
    await this.#writeIfCacheable(key, value, tags);
  }

  async invalidateKey(key: string): Promise<void> {
    if (this.#policy.mode === "none") {
      return;
    }
    const activeTx = this.#ambientContext.getCurrent()?.activeTransaction ?? null;
    if (activeTx !== null) {
      activeTx.onCommit(async () => {
        await this.#deleteNow(key);
      });
      return;
    }
    await this.#deleteNow(key);
  }

  async invalidateTag(tag: string): Promise<void> {
    if (this.#policy.mode === "none") {
      return;
    }
    const activeTx = this.#ambientContext.getCurrent()?.activeTransaction ?? null;
    if (activeTx !== null) {
      activeTx.onCommit(async () => {
        await this.#deleteByTagNow(tag);
      });
      return;
    }
    await this.#deleteByTagNow(tag);
  }

  async invalidatePattern(pattern: string): Promise<void> {
    if (this.#policy.mode === "none") {
      return;
    }
    const activeTx = this.#ambientContext.getCurrent()?.activeTransaction ?? null;
    if (activeTx !== null) {
      activeTx.onCommit(async () => {
        await this.#deleteByPatternNow(pattern);
      });
      return;
    }
    await this.#deleteByPatternNow(pattern);
  }

  async drain(): Promise<void> {
    if (this.#pendingRefreshes.size === 0) {
      return;
    }
    await Promise.allSettled(this.#pendingRefreshes);
    if (this.#pendingRefreshes.size > 0) {
      await this.drain();
    }
  }

  #scheduleBackgroundRefresh<TValue>(
    key: string,
    loader: () => Promise<TValue>,
    tags: readonly string[],
  ): void {
    const detachedFrame = this.#createDetachedFrame();
    const slot: { promise?: Promise<void> } = {};
    const executeRefresh = async (): Promise<void> => {
      const run = async (): Promise<void> => {
        try {
          await this.#singleflight.execute(`swr:${key}`, async () => {
            const loadToken = this.#beginLoad(key);
            try {
              const fresh = await loader();
              if (!loadToken.invalidated) {
                await this.#writeIfCacheable(key, fresh, tags);
              }
              return fresh;
            } finally {
              this.#endLoad(key, loadToken);
            }
          });
        } catch {
          // Background revalidation errors are swallowed to preserve stale serving.
        }
      };

      try {
        await Promise.resolve();
        if (detachedFrame !== undefined) {
          await this.#ambientContext.run(detachedFrame, run);
        } else {
          await run();
        }
      } finally {
        if (slot.promise !== undefined) {
          this.#pendingRefreshes.delete(slot.promise);
        }
      }
    };

    const refreshPromise = executeRefresh();
    slot.promise = refreshPromise;
    this.#pendingRefreshes.add(refreshPromise);
    void refreshPromise;
  }

  #createDetachedFrame(): ExecutionContextFrame | undefined {
    const current = this.#ambientContext.getCurrent();
    if (current === undefined) {
      return undefined;
    }
    return {
      correlationId: current.correlationId,
      traceId: current.traceId,
      spanId: current.spanId,
      ...(current.parentSpanId === undefined ? {} : { parentSpanId: current.parentSpanId }),
      ...(current.traceFlags === undefined ? {} : { traceFlags: current.traceFlags }),
      ...(current.tracestate === undefined ? {} : { tracestate: current.tracestate }),
      ...(current.baggage === undefined ? {} : { baggage: new Map(current.baggage) }),
      tenantId: current.tenantId,
      tenantTier: current.tenantTier,
      actor: current.actor,
      deadlineSignal: new AbortController().signal,
      deadlineAtMonotonicMs: Number.POSITIVE_INFINITY,
      idempotencyKey: null,
      activeTransaction: null,
      isPublicRoute: current.isPublicRoute,
      recentWrites: new Map(),
      fencingTokens: new Map(),
    };
  }

  #resolveCacheTtl(value: unknown): { readonly ttlMs: number; readonly allowSwr: boolean } | null {
    if (!this.#shouldCache(value)) {
      return null;
    }
    if (
      this.#negativeCacheTtlMs !== undefined &&
      MultiTierCacheCoordinator.#isNegativeValue(value)
    ) {
      if (!Number.isFinite(this.#negativeCacheTtlMs) || this.#negativeCacheTtlMs <= 0) {
        return null;
      }
      const ttlMs = this.computeJitteredTtlMs(this.#negativeCacheTtlMs);
      return ttlMs > 0 ? { ttlMs, allowSwr: false } : null;
    }
    const ttlMs = this.computeJitteredTtlMs();
    if (ttlMs <= 0) {
      const swrMs = this.#policy.staleWhileRevalidateMs ?? 0;
      if (Number.isFinite(swrMs) && swrMs > 0) {
        return { ttlMs: 0, allowSwr: true };
      }
      return null;
    }
    return { ttlMs, allowSwr: true };
  }

  #writeL1IfCacheable(key: string, value: unknown, tags: readonly string[]): number | null {
    const resolved = this.#resolveCacheTtl(value);
    if (resolved === null) {
      return null;
    }
    this.#l1.set(key, value, {
      ttlMs: resolved.ttlMs,
      ...(resolved.allowSwr && this.#policy.staleWhileRevalidateMs !== undefined
        ? { staleWhileRevalidateMs: this.#policy.staleWhileRevalidateMs }
        : {}),
      tags,
    });
    return resolved.ttlMs;
  }

  async #writeIfCacheable(key: string, value: unknown, tags: readonly string[]): Promise<void> {
    const ttlMs = this.#writeL1IfCacheable(key, value, tags);
    if (ttlMs === null) {
      return;
    }
    if (this.#l2 !== undefined && ttlMs > 0) {
      await this.#safeL2Set(key, value, ttlMs, tags);
    }
  }

  async #deleteNow(key: string): Promise<void> {
    this.#invalidateInFlightKey(key);
    this.#l1.delete(key);
    if (this.#l2 !== undefined) {
      await this.#safeL2Delete(key);
    }
  }

  async #deleteByTagNow(tag: string): Promise<void> {
    for (const [key, tokens] of this.#activeLoads.entries()) {
      for (const token of tokens) {
        token.invalidated = true;
      }
      this.#singleflight.forget(key);
      this.#singleflight.forget(`swr:${key}`);
    }
    this.#l1.deleteByTag(tag);
    if (this.#l2 !== undefined) {
      await this.#safeL2DeleteByTag(tag);
    }
  }

  async #deleteByPatternNow(pattern: string): Promise<void> {
    const prefix = MultiTierCacheCoordinator.#stripTrailingWildcards(pattern);
    for (const [key, tokens] of this.#activeLoads.entries()) {
      if (key.startsWith(prefix)) {
        for (const token of tokens) {
          token.invalidated = true;
        }
        this.#singleflight.forget(key);
        this.#singleflight.forget(`swr:${key}`);
      }
    }
    this.#l1.deleteByPattern(pattern);
    if (this.#l2 !== undefined) {
      await this.#safeL2DeleteByPattern(pattern);
    }
  }

  #beginLoad(key: string): { invalidated: boolean } {
    const token = { invalidated: false };
    let bucket = this.#activeLoads.get(key);
    if (bucket === undefined) {
      bucket = new Set<{ invalidated: boolean }>();
      this.#activeLoads.set(key, bucket);
    }
    bucket.add(token);
    return token;
  }

  #endLoad(key: string, token: { invalidated: boolean }): void {
    const bucket = this.#activeLoads.get(key);
    if (bucket !== undefined) {
      bucket.delete(token);
      if (bucket.size === 0) {
        this.#activeLoads.delete(key);
      }
    }
  }

  #invalidateInFlightKey(key: string): void {
    const bucket = this.#activeLoads.get(key);
    if (bucket !== undefined) {
      for (const token of bucket) {
        token.invalidated = true;
      }
    }
    this.#singleflight.forget(key);
    this.#singleflight.forget(`swr:${key}`);
  }

  async #safeL2Get<TValue>(key: string): Promise<TValue | null> {
    const l2 = this.#l2;
    if (l2 === undefined) {
      return null;
    }
    try {
      const res = await l2.get<TValue>(key);
      if (!res.ok) {
        this.#handleL2Failure("get", res.error);
        return null;
      }
      return res.value;
    } catch (error: unknown) {
      this.#handleL2Failure("get", error);
      return null;
    }
  }

  async #safeL2Set(
    key: string,
    value: unknown,
    ttlMs: number,
    tags: readonly string[],
  ): Promise<void> {
    const l2 = this.#l2;
    if (l2 === undefined) {
      return;
    }
    try {
      const res = await l2.set(key, value, { ttlMs, tags });
      if (!res.ok) {
        this.#handleL2Failure("set", res.error);
      }
    } catch (error: unknown) {
      this.#handleL2Failure("set", error);
    }
  }

  async #safeL2Delete(key: string): Promise<void> {
    const l2 = this.#l2;
    if (l2 === undefined) {
      return;
    }
    try {
      const res = await l2.delete(key);
      if (!res.ok) {
        this.#handleL2Failure("delete", res.error);
      }
    } catch (error: unknown) {
      this.#handleL2Failure("delete", error);
    }
  }

  async #safeL2DeleteByTag(tag: string): Promise<void> {
    const l2 = this.#l2;
    if (l2 === undefined) {
      return;
    }
    try {
      const res = await l2.deleteByTag(tag);
      if (!res.ok) {
        this.#handleL2Failure("deleteByTag", res.error);
      }
    } catch (error: unknown) {
      this.#handleL2Failure("deleteByTag", error);
    }
  }

  async #safeL2DeleteByPattern(pattern: string): Promise<void> {
    const l2 = this.#l2;
    if (l2 === undefined) {
      return;
    }
    try {
      const res = await l2.deleteByPattern(pattern);
      if (!res.ok) {
        this.#handleL2Failure("deleteByPattern", res.error);
      }
    } catch (error: unknown) {
      this.#handleL2Failure("deleteByPattern", error);
    }
  }

  #handleL2Failure(op: string, error: unknown): void {
    this.#onL2Error?.(op, error);
    if (this.#l2FailureMode === "fail-closed") {
      if (error instanceof Error) {
        throw error;
      }
      if (isPlatformFault(error)) {
        throw new Error(`L2 cache operation "${op}" failed (${error.code}): ${error.message}`);
      }
      throw new Error(`L2 cache operation "${op}" failed.`);
    }
  }

  static #defaultShouldCache(value: unknown): boolean {
    if (value === undefined) {
      return false;
    }
    if (typeof value === "object" && value !== null && "ok" in value && value.ok === false) {
      return false;
    }
    return true;
  }

  static #isNegativeValue(value: unknown): boolean {
    if (value === null) {
      return true;
    }
    return (
      typeof value === "object" &&
      "ok" in value &&
      value.ok === true &&
      "value" in value &&
      value.value === null
    );
  }

  static #stripTrailingWildcards(pattern: string): string {
    let end = pattern.length;
    while (end > 0 && pattern[end - 1] === "*") {
      end -= 1;
    }
    return pattern.slice(0, end);
  }

  static #assertFromLoader<TValue>(
    _loader: () => Promise<TValue>,
    _value: unknown,
  ): asserts _value is TValue {
    // Cache entries for a given key share the loader's value type.
  }
}
