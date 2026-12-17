import type { ClockPort } from "../../domain/index.js";

export class BoundedLruCache {
  readonly #entries = new Map<
    string,
    {
      readonly value: unknown;
      readonly byteSize: number;
      readonly expiresAtMonotonicMs: number;
      readonly staleUntilMonotonicMs: number;
      readonly tags: readonly string[];
    }
  >();
  readonly #maxItems: number;
  readonly #maxBytes: number;
  readonly #clock: ClockPort;
  #currentBytes = 0;

  constructor(options: {
    readonly maxItems?: number;
    readonly maxBytes?: number;
    readonly clock: ClockPort;
  }) {
    this.#maxItems = Math.max(1, options.maxItems ?? 1000);
    this.#maxBytes = Math.max(1024, options.maxBytes ?? 8 * 1024 * 1024);
    this.#clock = options.clock;
  }

  get(key: string): { readonly value: unknown; readonly stale: boolean } | null {
    const entry = this.#entries.get(key);
    if (entry === undefined) {
      return null;
    }
    const now = this.#clock.monotonicMs();
    if (now > entry.staleUntilMonotonicMs) {
      this.delete(key);
      return null;
    }
    this.#entries.delete(key);
    this.#entries.set(key, entry);
    return { value: entry.value, stale: now > entry.expiresAtMonotonicMs };
  }

  set(
    key: string,
    value: unknown,
    options: {
      readonly ttlMs: number;
      readonly staleWhileRevalidateMs?: number;
      readonly tags?: readonly string[];
    },
  ): void {
    const byteSize = BoundedLruCache.#estimateBytes(value);
    if (byteSize > this.#maxBytes) {
      return;
    }
    if (this.#entries.has(key)) {
      this.delete(key);
    }
    while (this.#entries.size >= this.#maxItems || this.#currentBytes + byteSize > this.#maxBytes) {
      const oldestKey = this.#entries.keys().next().value;
      if (oldestKey === undefined) {
        break;
      }
      this.delete(oldestKey);
    }
    const now = this.#clock.monotonicMs();
    const expiresAtMonotonicMs = now + options.ttlMs;
    const staleUntilMonotonicMs = expiresAtMonotonicMs + (options.staleWhileRevalidateMs ?? 0);
    this.#entries.set(key, {
      value,
      byteSize,
      expiresAtMonotonicMs,
      staleUntilMonotonicMs,
      tags: options.tags ?? [],
    });
    this.#currentBytes += byteSize;
  }

  delete(key: string): boolean {
    const existing = this.#entries.get(key);
    if (existing === undefined) {
      return false;
    }
    this.#currentBytes = Math.max(0, this.#currentBytes - existing.byteSize);
    return this.#entries.delete(key);
  }

  deleteByTag(tag: string): number {
    let removed = 0;
    for (const [key, entry] of this.#entries) {
      if (entry.tags.includes(tag)) {
        this.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  deleteByPattern(prefix: string): number {
    let removed = 0;
    for (const key of this.#entries.keys()) {
      if (key.startsWith(prefix)) {
        this.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  get size(): number {
    return this.#entries.size;
  }

  get currentBytes(): number {
    return this.#currentBytes;
  }

  static #estimateBytes(value: unknown): number {
    if (value === undefined) {
      return 8;
    }
    try {
      return Buffer.byteLength(JSON.stringify(value), "utf8");
    } catch {
      return 256;
    }
  }
}
