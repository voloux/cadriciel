import { err, ok, validationFault } from "../../result-pipeline/index.js";

import type { ClockPort } from "../../domain/index.js";
import type { KeyValueCachePort } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";

export class InboxDeduplicator {
  readonly #processedIds = new Map<string, number>();
  readonly #inFlight = new Map<string, Promise<boolean>>();
  readonly #maxEntries: number;
  readonly #ttlMs: number;
  readonly #clock: ClockPort | undefined;
  readonly #cache: KeyValueCachePort | undefined;
  readonly #cacheKeyPrefix: string;

  constructor(
    options: {
      readonly maxEntries?: number;
      readonly ttlMs?: number;
      readonly clock?: ClockPort;
      readonly cache?: KeyValueCachePort;
      readonly cacheKeyPrefix?: string;
    } = {},
  ) {
    const rawMax = options.maxEntries ?? 50_000;
    this.#maxEntries = Number.isFinite(rawMax) && rawMax >= 1 ? Math.floor(rawMax) : 50_000;
    const rawTtl = options.ttlMs ?? 86_400_000;
    this.#ttlMs = Number.isFinite(rawTtl) && rawTtl >= 1 ? rawTtl : 86_400_000;
    this.#clock = options.clock;
    this.#cache = options.cache;
    this.#cacheKeyPrefix = options.cacheKeyPrefix ?? "inbox:dedup:";
  }

  async processOnce<TValue>(
    eventId: string,
    handler: () => Promise<Result<TValue, PlatformFault>>,
  ): Promise<Result<{ readonly deduplicated: boolean; readonly value?: TValue }, PlatformFault>> {
    const normalizedId = eventId.trim();
    if (normalizedId.length === 0) {
      return err(
        validationFault(
          [
            {
              path: "eventId",
              code: "INVALID_EVENT_ID",
              message: "Event ID must be a non-empty string.",
            },
          ],
          "Inbox deduplication requires a non-empty eventId.",
        ),
      );
    }
    return this.#processOnceNormalized(normalizedId, handler);
  }

  hasProcessed(eventId: string): boolean {
    const normalizedId = eventId.trim();
    if (normalizedId.length === 0) {
      return false;
    }
    const expiresAt = this.#processedIds.get(normalizedId);
    if (expiresAt === undefined) {
      return false;
    }
    if (this.#nowMs() >= expiresAt) {
      this.#processedIds.delete(normalizedId);
      return false;
    }
    this.#processedIds.delete(normalizedId);
    this.#processedIds.set(normalizedId, expiresAt);
    return true;
  }

  async #processOnceNormalized<TValue>(
    normalizedId: string,
    handler: () => Promise<Result<TValue, PlatformFault>>,
  ): Promise<Result<{ readonly deduplicated: boolean; readonly value?: TValue }, PlatformFault>> {
    if (this.hasProcessed(normalizedId)) {
      return ok({ deduplicated: true });
    }

    const existingInFlight = this.#inFlight.get(normalizedId);
    if (existingInFlight !== undefined) {
      const processedByLeader = await existingInFlight;
      if (processedByLeader) {
        return ok({ deduplicated: true });
      }
      return this.#processOnceNormalized(normalizedId, handler);
    }

    let resolveLeader: ((processed: boolean) => void) | undefined;
    const leaderGate = new Promise<boolean>((resolve) => {
      resolveLeader = resolve;
    });
    this.#inFlight.set(normalizedId, leaderGate);

    let processed = false;
    try {
      if (this.#cache !== undefined) {
        const cacheKey = `${this.#cacheKeyPrefix}${normalizedId}`;
        const cached = await this.#cache.get<boolean>(cacheKey);
        if (cached.ok && cached.value === true) {
          this.#markProcessed(normalizedId);
          processed = true;
          return ok({ deduplicated: true });
        }
      }

      const result = await handler();
      if (!result.ok) {
        return result;
      }

      this.#markProcessed(normalizedId);
      if (this.#cache !== undefined) {
        const cacheKey = `${this.#cacheKeyPrefix}${normalizedId}`;
        await this.#cache.set(cacheKey, true, { ttlMs: this.#ttlMs });
      }
      processed = true;
      return ok({ deduplicated: false, value: result.value });
    } finally {
      if (this.#inFlight.get(normalizedId) === leaderGate) {
        this.#inFlight.delete(normalizedId);
      }
      resolveLeader?.(processed);
    }
  }

  #markProcessed(normalizedId: string): void {
    const now = this.#nowMs();
    this.#processedIds.delete(normalizedId);
    this.#processedIds.set(normalizedId, now + this.#ttlMs);

    for (const [key, expiresAt] of this.#processedIds) {
      if (now >= expiresAt) {
        this.#processedIds.delete(key);
      } else {
        break;
      }
    }

    while (this.#processedIds.size > this.#maxEntries) {
      const oldestKey = this.#processedIds.keys().next().value;
      if (oldestKey === undefined) {
        break;
      }
      this.#processedIds.delete(oldestKey);
    }
  }

  #nowMs(): number {
    return this.#clock?.nowMs() ?? Date.now();
  }
}
