import { SystemClock } from "../../domain/index.js";
import {
  domainConflict,
  err,
  internalFault,
  ok,
  transientFault,
  validationFault,
} from "../../result-pipeline/index.js";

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

  async get<TValue = unknown>(
    key: string,
    options?: { readonly signal?: AbortSignal | undefined },
  ): Promise<Result<TValue | null, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("CACHE_ABORTED", "Cache get aborted."));
    }
    const entry = this.#entries.get(key);
    if (entry === undefined) {
      return ok(null);
    }
    if (
      entry.expiresAtMonotonicMs !== null &&
      this.#clock.monotonicMs() >= entry.expiresAtMonotonicMs
    ) {
      this.#entries.delete(key);
      return ok(null);
    }
    try {
      const isExpected = (_val: unknown): _val is TValue => key.length >= 0;
      const cloned = structuredClone(entry.value);
      if (isExpected(cloned)) {
        return ok(cloned);
      }
      return ok(null);
    } catch {
      return err(internalFault(undefined, `Failed to clone cached value for key "${key}".`));
    }
  }

  async set(
    key: string,
    value: unknown,
    options?: {
      readonly ttlMs?: number;
      readonly tags?: readonly string[];
      readonly signal?: AbortSignal | undefined;
    },
  ): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("CACHE_ABORTED", "Cache set aborted."));
    }
    if (options?.ttlMs !== undefined && !Number.isFinite(options.ttlMs)) {
      return err(
        validationFault(
          [{ path: "ttlMs", code: "INVALID_TTL", message: "Cache ttlMs must be a finite number." }],
          "Invalid cache TTL.",
        ),
      );
    }
    let clonedValue: unknown;
    try {
      clonedValue = structuredClone(value);
    } catch {
      return err(internalFault(undefined, `Failed to clone cache value for key "${key}".`));
    }
    if (options?.ttlMs !== undefined && options.ttlMs <= 0) {
      this.#entries.delete(key);
      return ok(undefined);
    }
    const expiresAtMonotonicMs =
      options?.ttlMs === undefined ? null : this.#clock.monotonicMs() + options.ttlMs;
    this.#entries.set(key, {
      value: clonedValue,
      expiresAtMonotonicMs,
      tags: options?.tags === undefined ? [] : [...options.tags],
    });
    return ok(undefined);
  }

  async delete(
    key: string,
    options?: { readonly signal?: AbortSignal | undefined },
  ): Promise<Result<boolean, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("CACHE_ABORTED", "Cache delete aborted."));
    }
    return ok(this.#entries.delete(key));
  }

  async deleteByTag(
    tag: string,
    options?: { readonly signal?: AbortSignal | undefined },
  ): Promise<Result<number, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("CACHE_ABORTED", "Cache deleteByTag aborted."));
    }
    let count = 0;
    for (const [key, entry] of this.#entries) {
      if (entry.tags.includes(tag)) {
        this.#entries.delete(key);
        count += 1;
      }
    }
    return ok(count);
  }

  async deleteByPattern(
    pattern: string,
    options?: { readonly signal?: AbortSignal | undefined },
  ): Promise<Result<number, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("CACHE_ABORTED", "Cache deleteByPattern aborted."));
    }
    let count = 0;
    const hasWildcard = pattern.includes("*") || pattern.includes("?");
    for (const key of this.#entries.keys()) {
      const matched = hasWildcard
        ? InMemoryCacheAdapter.#matchesGlob(pattern, key)
        : key.startsWith(pattern);
      if (matched) {
        this.#entries.delete(key);
        count += 1;
      }
    }
    return ok(count);
  }

  async increment(
    key: string,
    options?: {
      readonly delta?: number;
      readonly windowMs?: number;
      readonly signal?: AbortSignal | undefined;
    },
  ): Promise<Result<number, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("CACHE_ABORTED", "Cache increment aborted."));
    }
    const delta = options?.delta ?? 1;
    if (!Number.isFinite(delta)) {
      return err(
        validationFault(
          [
            {
              path: "delta",
              code: "INVALID_DELTA",
              message: "Increment delta must be a finite number.",
            },
          ],
          "Invalid increment delta.",
        ),
      );
    }
    if (
      options?.windowMs !== undefined &&
      (!Number.isFinite(options.windowMs) || options.windowMs <= 0)
    ) {
      return err(
        validationFault(
          [
            {
              path: "windowMs",
              code: "INVALID_WINDOW",
              message: "Increment windowMs must be a positive finite number.",
            },
          ],
          "Invalid increment window.",
        ),
      );
    }

    const now = this.#clock.monotonicMs();
    const existing = this.#entries.get(key);
    let current = 0;
    let expiresAtMonotonicMs: number | null =
      options?.windowMs === undefined ? null : now + options.windowMs;
    if (
      existing !== undefined &&
      (existing.expiresAtMonotonicMs === null || now < existing.expiresAtMonotonicMs)
    ) {
      if (typeof existing.value !== "number" || !Number.isFinite(existing.value)) {
        return err(
          domainConflict("NON_NUMERIC_VALUE", `Cannot increment non-numeric cache entry "${key}".`),
        );
      }
      current = existing.value;
      expiresAtMonotonicMs = existing.expiresAtMonotonicMs;
    }
    const next = current + delta;
    this.#entries.set(key, { value: next, expiresAtMonotonicMs, tags: [] });
    return ok(next);
  }

  async acquire(
    resourceKey: string,
    options: {
      readonly ownerId: string;
      readonly ttlMs: number;
      readonly signal?: AbortSignal | undefined;
    },
  ): Promise<Result<LockHandle | null, PlatformFault>> {
    await Promise.resolve();
    if (options.signal?.aborted === true) {
      return err(transientFault("CACHE_ABORTED", "Lock acquire aborted."));
    }
    if (!Number.isFinite(options.ttlMs) || options.ttlMs <= 0) {
      return err(
        validationFault(
          [
            {
              path: "ttlMs",
              code: "INVALID_TTL",
              message: "Lock ttlMs must be a positive finite number.",
            },
          ],
          "Invalid lock TTL.",
        ),
      );
    }
    const now = this.#clock.monotonicMs();
    const existing = this.#locks.get(resourceKey);
    if (existing !== undefined && existing.expiresAtMonotonicMs > now) {
      return ok(null);
    }
    const fencingToken = (this.#fencingCounters.get(resourceKey) ?? 0) + 1;
    this.#fencingCounters.set(resourceKey, fencingToken);
    let handleExpiresAtMs = now + options.ttlMs;
    this.#locks.set(resourceKey, {
      ownerId: options.ownerId,
      fencingToken,
      expiresAtMonotonicMs: handleExpiresAtMs,
    });

    const handle: LockHandle = {
      resourceKey,
      ownerId: options.ownerId,
      fencingToken,
      get expiresAtMonotonicMs(): number {
        return handleExpiresAtMs;
      },
      renew: async (ttlMs = options.ttlMs): Promise<Result<boolean, PlatformFault>> => {
        await Promise.resolve();
        if (!Number.isFinite(ttlMs) || ttlMs <= 0) {
          return err(
            validationFault(
              [
                {
                  path: "ttlMs",
                  code: "INVALID_TTL",
                  message: "Lock renewal ttlMs must be a positive finite number.",
                },
              ],
              "Invalid lock renewal TTL.",
            ),
          );
        }
        const renewNow = this.#clock.monotonicMs();
        const active = this.#locks.get(resourceKey);
        if (
          active === undefined ||
          active.ownerId !== options.ownerId ||
          active.fencingToken !== fencingToken ||
          active.expiresAtMonotonicMs <= renewNow
        ) {
          return ok(false);
        }
        const nextExpiry = renewNow + ttlMs;
        active.expiresAtMonotonicMs = nextExpiry;
        handleExpiresAtMs = nextExpiry;
        return ok(true);
      },
      release: async (): Promise<Result<void, PlatformFault>> => {
        await Promise.resolve();
        const releaseNow = this.#clock.monotonicMs();
        const active = this.#locks.get(resourceKey);
        if (
          active !== undefined &&
          active.ownerId === options.ownerId &&
          active.fencingToken === fencingToken &&
          active.expiresAtMonotonicMs > releaseNow
        ) {
          this.#locks.delete(resourceKey);
        }
        return ok(undefined);
      },
    };
    return ok(handle);
  }

  async getCurrentFencingToken(
    resourceKey: string,
    options?: { readonly signal?: AbortSignal | undefined },
  ): Promise<Result<number, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("CACHE_ABORTED", "Fencing token lookup aborted."));
    }
    return ok(this.#fencingCounters.get(resourceKey) ?? 0);
  }

  async dispose(): Promise<void> {
    await Promise.resolve();
    this.#entries.clear();
    this.#locks.clear();
    this.#fencingCounters.clear();
  }

  static #matchesGlob(pattern: string, text: string): boolean {
    let pIdx = 0;
    let tIdx = 0;
    let starIdx = -1;
    let matchIdx = 0;

    while (tIdx < text.length) {
      if (pIdx < pattern.length && (pattern[pIdx] === "?" || pattern[pIdx] === text[tIdx])) {
        pIdx += 1;
        tIdx += 1;
      } else if (pIdx < pattern.length && pattern[pIdx] === "*") {
        starIdx = pIdx;
        matchIdx = tIdx;
        pIdx += 1;
      } else if (starIdx !== -1) {
        pIdx = starIdx + 1;
        matchIdx += 1;
        tIdx = matchIdx;
      } else {
        return false;
      }
    }

    while (pIdx < pattern.length && pattern[pIdx] === "*") {
      pIdx += 1;
    }
    return pIdx === pattern.length;
  }
}
