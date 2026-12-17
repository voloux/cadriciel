import { BoundedLruCache } from "./bounded_lru_cache.js";
import { SingleflightGroup } from "./singleflight_group.js";

import type { ClockPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type { KeyValueCachePort } from "../../ports/index.js";
import type { RepositoryCachePolicy } from "../types/repository_cache_policy.js";

export class MultiTierCacheCoordinator {
  readonly #l1: BoundedLruCache;
  readonly #l2?: KeyValueCachePort;
  readonly #singleflight = new SingleflightGroup();
  readonly #ambientContext: AmbientContextStore;
  readonly #policy: RepositoryCachePolicy;
  readonly #randomProvider: () => number;

  constructor(options: {
    readonly policy: RepositoryCachePolicy;
    readonly clock: ClockPort;
    readonly ambientContext: AmbientContextStore;
    readonly l2?: KeyValueCachePort;
    readonly randomProvider?: () => number;
  }) {
    this.#policy = options.policy;
    this.#ambientContext = options.ambientContext;
    if (options.l2 !== undefined) {
      this.#l2 = options.l2;
    }
    this.#randomProvider = options.randomProvider ?? Math.random;
    this.#l1 = new BoundedLruCache({
      clock: options.clock,
      ...(options.policy.l1MaxItems === undefined ? {} : { maxItems: options.policy.l1MaxItems }),
      ...(options.policy.l1MaxBytes === undefined ? {} : { maxBytes: options.policy.l1MaxBytes }),
    });
  }

  computeJitteredTtlMs(baseTtlMs = this.#policy.ttlMs): number {
    const jitterPct = this.#policy.ttlJitterPercent ?? 10;
    if (jitterPct <= 0) {
      return baseTtlMs;
    }
    const spread = (jitterPct / 100) * baseTtlMs;
    const offset = (this.#randomProvider() * 2 - 1) * spread;
    return Math.max(1, Math.round(baseTtlMs + offset));
  }

  async getOrLoad<TValue>(
    key: string,
    loader: () => Promise<TValue>,
    tags: readonly string[] = this.#policy.tags ?? [],
  ): Promise<TValue> {
    if (this.#policy.mode === "none") {
      return loader();
    }
    const activeTx = this.#ambientContext.getCurrent()?.activeTransaction ?? null;
    if (activeTx !== null) {
      return loader();
    }

    const isExpected = (_val: unknown): _val is TValue => key.length >= 0;
    const l1Hit = this.#l1.get(key);
    if (l1Hit !== null && isExpected(l1Hit.value)) {
      if (l1Hit.stale) {
        const refresh = async (): Promise<void> => {
          try {
            await this.#singleflight.execute(`swr:${key}`, async () => {
              const fresh = await loader();
              await this.#writeNow(key, fresh, tags);
              return fresh;
            });
          } catch {
            // Background revalidation errors are swallowed to preserve stale serving.
          }
        };
        void refresh();
      }
      return l1Hit.value;
    }

    if (this.#l2 !== undefined) {
      const l2Hit = await this.#l2.get<TValue>(key);
      if (l2Hit.ok && l2Hit.value !== null) {
        const ttlMs = this.computeJitteredTtlMs();
        this.#l1.set(key, l2Hit.value, {
          ttlMs,
          ...(this.#policy.staleWhileRevalidateMs === undefined
            ? {}
            : { staleWhileRevalidateMs: this.#policy.staleWhileRevalidateMs }),
          tags,
        });
        return l2Hit.value;
      }
    }

    return this.#singleflight.execute(key, async () => {
      const loaded = await loader();
      await this.#writeNow(key, loaded, tags);
      return loaded;
    });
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
        await this.#writeNow(key, value, tags);
      });
      return;
    }
    await this.#writeNow(key, value, tags);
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
        this.#l1.deleteByTag(tag);
        if (this.#l2 !== undefined) {
          await this.#l2.deleteByTag(tag);
        }
      });
      return;
    }
    this.#l1.deleteByTag(tag);
    if (this.#l2 !== undefined) {
      await this.#l2.deleteByTag(tag);
    }
  }

  async invalidatePattern(prefix: string): Promise<void> {
    if (this.#policy.mode === "none") {
      return;
    }
    const activeTx = this.#ambientContext.getCurrent()?.activeTransaction ?? null;
    if (activeTx !== null) {
      activeTx.onCommit(async () => {
        this.#l1.deleteByPattern(prefix);
        if (this.#l2 !== undefined) {
          await this.#l2.deleteByPattern(prefix);
        }
      });
      return;
    }
    this.#l1.deleteByPattern(prefix);
    if (this.#l2 !== undefined) {
      await this.#l2.deleteByPattern(prefix);
    }
  }

  async #writeNow(key: string, value: unknown, tags: readonly string[]): Promise<void> {
    const ttlMs = this.computeJitteredTtlMs();
    this.#l1.set(key, value, {
      ttlMs,
      ...(this.#policy.staleWhileRevalidateMs === undefined
        ? {}
        : { staleWhileRevalidateMs: this.#policy.staleWhileRevalidateMs }),
      tags,
    });
    if (this.#l2 !== undefined) {
      await this.#l2.set(key, value, { ttlMs, tags });
    }
  }

  async #deleteNow(key: string): Promise<void> {
    this.#l1.delete(key);
    if (this.#l2 !== undefined) {
      await this.#l2.delete(key);
    }
  }
}
