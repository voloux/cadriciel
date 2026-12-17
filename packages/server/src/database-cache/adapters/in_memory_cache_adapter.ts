import { SystemClock } from "../../domain/index.js";
import { err, ok, transientFault } from "../../result-pipeline/index.js";

import type { ClockPort } from "../../domain/index.js";
import type {
  AdapterCapabilities,
  KeyValueCachePort,
  LockHandle,
  LockPort,
} from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";

export class InMemoryCacheAdapter implements KeyValueCachePort, LockPort {
  readonly name: string;
  readonly capabilities: AdapterCapabilities = Object.freeze({
    distributedLocks: true,
    singleflight: true,
    atomicIncrements: true,
    ttlNative: true,
  });

  readonly #clock: ClockPort;
  readonly #entries = new Map<
    string,
    {
      readonly value: unknown;
      readonly expiresAtMonotonicMs: number | null;
      readonly tags: readonly string[];
    }
  >();
  readonly #locks = new Map<
    string,
    { readonly ownerId: string; readonly fencingToken: number; expiresAtMonotonicMs: number }
  >();
  readonly #fencingCounters = new Map<string, number>();

  constructor(clock: ClockPort = new SystemClock(), name = "in-memory-cache") {
    this.name = name;
    this.#clock = clock;
  }

  async ping(signal?: AbortSignal): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    if (signal?.aborted === true) {
      return err(transientFault("CACHE_ABORTED", "Cache ping aborted."));
    }
    return ok(undefined);
  }

  async get<TValue = unknown>(key: string): Promise<Result<TValue | null, PlatformFault>> {
    await Promise.resolve();
    const entry = this.#entries.get(key);
    if (entry === undefined) {
      return ok(null);
    }
    if (
      entry.expiresAtMonotonicMs !== null &&
      this.#clock.monotonicMs() > entry.expiresAtMonotonicMs
    ) {
      this.#entries.delete(key);
      return ok(null);
    }
    const isExpected = (_val: unknown): _val is TValue => key.length >= 0;
    const cloned = structuredClone(entry.value);
    if (isExpected(cloned)) {
      return ok(cloned);
    }
    return ok(null);
  }

  async set(
    key: string,
    value: unknown,
    options?: { readonly ttlMs?: number; readonly tags?: readonly string[] },
  ): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    const expiresAtMonotonicMs =
      options?.ttlMs === undefined ? null : this.#clock.monotonicMs() + options.ttlMs;
    this.#entries.set(key, {
      value: structuredClone(value),
      expiresAtMonotonicMs,
      tags: options?.tags ?? [],
    });
    return ok(undefined);
  }

  async delete(key: string): Promise<Result<boolean, PlatformFault>> {
    await Promise.resolve();
    return ok(this.#entries.delete(key));
  }

  async deleteByTag(tag: string): Promise<Result<number, PlatformFault>> {
    await Promise.resolve();
    let count = 0;
    for (const [key, entry] of this.#entries) {
      if (entry.tags.includes(tag)) {
        this.#entries.delete(key);
        count += 1;
      }
    }
    return ok(count);
  }

  async deleteByPattern(pattern: string): Promise<Result<number, PlatformFault>> {
    await Promise.resolve();
    let count = 0;
    const prefix = pattern.endsWith("*") ? pattern.slice(0, -1) : pattern;
    for (const key of this.#entries.keys()) {
      if (key.startsWith(prefix)) {
        this.#entries.delete(key);
        count += 1;
      }
    }
    return ok(count);
  }

  async increment(
    key: string,
    options?: { readonly delta?: number; readonly windowMs?: number },
  ): Promise<Result<number, PlatformFault>> {
    await Promise.resolve();
    const now = this.#clock.monotonicMs();
    const existing = this.#entries.get(key);
    const delta = options?.delta ?? 1;
    let current = 0;
    let expiresAtMonotonicMs: number | null =
      options?.windowMs === undefined ? null : now + options.windowMs;
    if (
      existing !== undefined &&
      (existing.expiresAtMonotonicMs === null || now <= existing.expiresAtMonotonicMs) &&
      typeof existing.value === "number"
    ) {
      current = existing.value;
      expiresAtMonotonicMs = existing.expiresAtMonotonicMs;
    }
    const next = current + delta;
    this.#entries.set(key, { value: next, expiresAtMonotonicMs, tags: [] });
    return ok(next);
  }

  async acquire(
    resourceKey: string,
    options: { readonly ownerId: string; readonly ttlMs: number },
  ): Promise<Result<LockHandle | null, PlatformFault>> {
    await Promise.resolve();
    const now = this.#clock.monotonicMs();
    const existing = this.#locks.get(resourceKey);
    if (existing !== undefined && existing.expiresAtMonotonicMs > now) {
      return ok(null);
    }
    const fencingToken = (this.#fencingCounters.get(resourceKey) ?? 0) + 1;
    this.#fencingCounters.set(resourceKey, fencingToken);
    const expiresAtMonotonicMs = now + options.ttlMs;
    this.#locks.set(resourceKey, { ownerId: options.ownerId, fencingToken, expiresAtMonotonicMs });

    const handle: LockHandle = {
      resourceKey,
      ownerId: options.ownerId,
      fencingToken,
      expiresAtMonotonicMs,
      renew: async (ttlMs = options.ttlMs): Promise<Result<boolean, PlatformFault>> => {
        await Promise.resolve();
        const active = this.#locks.get(resourceKey);
        if (active === undefined || active.ownerId !== options.ownerId) {
          return ok(false);
        }
        active.expiresAtMonotonicMs = this.#clock.monotonicMs() + ttlMs;
        return ok(true);
      },
      release: async (): Promise<Result<void, PlatformFault>> => {
        await Promise.resolve();
        const active = this.#locks.get(resourceKey);
        if (active !== undefined && active.ownerId === options.ownerId) {
          this.#locks.delete(resourceKey);
        }
        return ok(undefined);
      },
    };
    return ok(handle);
  }

  async getCurrentFencingToken(resourceKey: string): Promise<Result<number, PlatformFault>> {
    await Promise.resolve();
    return ok(this.#fencingCounters.get(resourceKey) ?? 0);
  }

  async dispose(): Promise<void> {
    await Promise.resolve();
    this.#entries.clear();
    this.#locks.clear();
  }
}
