import type { ClockPort } from "../../domain/index.js";

export class BoundedLruCache {
  static readonly #DEFAULT_MAX_ITEMS = 1000;
  static readonly #DEFAULT_MAX_BYTES = 8 * 1024 * 1024;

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
  readonly #tagIndex = new Map<string, Set<string>>();
  readonly #maxItems: number;
  readonly #maxBytes: number;
  readonly #clock: ClockPort;
  readonly #cloneOnRead: boolean;
  #currentBytes = 0;

  constructor(options: {
    readonly maxItems?: number;
    readonly maxBytes?: number;
    readonly cloneOnRead?: boolean;
    readonly clock: ClockPort;
  }) {
    this.#maxItems = BoundedLruCache.#normalizeBound(
      options.maxItems,
      BoundedLruCache.#DEFAULT_MAX_ITEMS,
    );
    this.#maxBytes = BoundedLruCache.#normalizeBound(
      options.maxBytes,
      BoundedLruCache.#DEFAULT_MAX_BYTES,
    );
    this.#cloneOnRead = options.cloneOnRead ?? true;
    this.#clock = options.clock;
  }

  get(key: string): { readonly value: unknown; readonly stale: boolean } | null {
    const entry = this.#entries.get(key);
    if (entry === undefined) {
      return null;
    }
    const now = this.#clock.monotonicMs();
    if (now >= entry.staleUntilMonotonicMs) {
      this.delete(key);
      return null;
    }
    const stale = now >= entry.expiresAtMonotonicMs;
    if (!stale) {
      this.#entries.delete(key);
      this.#entries.set(key, entry);
    }
    const value = this.#cloneOnRead
      ? BoundedLruCache.#cloneIfPlain(entry.value, new WeakMap())
      : entry.value;
    return { value, stale };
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
    if (this.#maxItems <= 0 || this.#maxBytes <= 0) {
      return;
    }
    if (!Number.isFinite(options.ttlMs) || options.ttlMs < 0) {
      this.delete(key);
      return;
    }
    const rawSwr = options.staleWhileRevalidateMs;
    const swrMs = rawSwr !== undefined && Number.isFinite(rawSwr) && rawSwr > 0 ? rawSwr : 0;
    if (options.ttlMs === 0 && swrMs === 0) {
      this.delete(key);
      return;
    }

    const tags =
      options.tags === undefined || options.tags.length === 0 ? [] : [...new Set(options.tags)];
    const byteSize = BoundedLruCache.#estimateEntryBytes(key, value, tags);
    if (byteSize > this.#maxBytes) {
      this.delete(key);
      return;
    }
    if (this.#entries.has(key)) {
      this.delete(key);
    }

    const now = this.#clock.monotonicMs();
    if (this.#entries.size >= this.#maxItems || this.#currentBytes + byteSize > this.#maxBytes) {
      this.#pruneExpired(now);
    }
    while (this.#entries.size >= this.#maxItems || this.#currentBytes + byteSize > this.#maxBytes) {
      const oldestKey = this.#entries.keys().next().value;
      if (oldestKey === undefined) {
        break;
      }
      this.delete(oldestKey);
    }

    const expiresAtMonotonicMs = now + options.ttlMs;
    const staleUntilMonotonicMs = expiresAtMonotonicMs + swrMs;
    if (!Number.isFinite(expiresAtMonotonicMs) || !Number.isFinite(staleUntilMonotonicMs)) {
      this.delete(key);
      return;
    }
    const storedValue = this.#cloneOnRead
      ? BoundedLruCache.#cloneIfPlain(value, new WeakMap())
      : value;

    this.#entries.set(key, {
      value: storedValue,
      byteSize,
      expiresAtMonotonicMs,
      staleUntilMonotonicMs,
      tags,
    });
    for (const tag of tags) {
      let bucket = this.#tagIndex.get(tag);
      if (bucket === undefined) {
        bucket = new Set<string>();
        this.#tagIndex.set(tag, bucket);
      }
      bucket.add(key);
    }
    this.#currentBytes += byteSize;
  }

  delete(key: string): boolean {
    const existing = this.#entries.get(key);
    if (existing === undefined) {
      return false;
    }
    this.#currentBytes = Math.max(0, this.#currentBytes - existing.byteSize);
    for (const tag of existing.tags) {
      const bucket = this.#tagIndex.get(tag);
      if (bucket !== undefined) {
        bucket.delete(key);
        if (bucket.size === 0) {
          this.#tagIndex.delete(tag);
        }
      }
    }
    return this.#entries.delete(key);
  }

  deleteByTag(tag: string): number {
    const bucket = this.#tagIndex.get(tag);
    if (bucket === undefined) {
      return 0;
    }
    let removed = 0;
    for (const key of bucket) {
      if (this.delete(key)) {
        removed += 1;
      }
    }
    return removed;
  }

  deleteByPattern(pattern: string): number {
    const prefix = BoundedLruCache.#stripTrailingWildcards(pattern);
    let removed = 0;
    for (const key of this.#entries.keys()) {
      if (key.startsWith(prefix) && this.delete(key)) {
        removed += 1;
      }
    }
    return removed;
  }

  clear(): void {
    this.#entries.clear();
    this.#tagIndex.clear();
    this.#currentBytes = 0;
  }

  get size(): number {
    return this.#entries.size;
  }

  get currentBytes(): number {
    return this.#currentBytes;
  }

  #pruneExpired(now: number): void {
    for (const [key, entry] of this.#entries.entries()) {
      if (now >= entry.staleUntilMonotonicMs) {
        this.delete(key);
      }
    }
  }

  static #normalizeBound(raw: number | undefined, fallback: number): number {
    if (raw === undefined || Number.isNaN(raw) || raw === Number.POSITIVE_INFINITY) {
      return fallback;
    }
    if (raw <= 0) {
      return 0;
    }
    return Math.trunc(raw);
  }

  static #stripTrailingWildcards(pattern: string): string {
    let end = pattern.length;
    while (end > 0 && pattern[end - 1] === "*") {
      end -= 1;
    }
    return pattern.slice(0, end);
  }

  static #estimateEntryBytes(key: string, value: unknown, tags: readonly string[]): number {
    let total = Buffer.byteLength(key, "utf8");
    for (const tag of tags) {
      total += Buffer.byteLength(tag, "utf8");
    }
    total += BoundedLruCache.#estimateValueBytes(value, new WeakSet());
    return Math.max(1, total);
  }

  static #estimateValueBytes(value: unknown, seen: WeakSet<object>): number {
    if (value === null || value === undefined) {
      return 8;
    }
    switch (typeof value) {
      case "boolean": {
        return 4;
      }
      case "number": {
        return 8;
      }
      case "bigint": {
        return 16 + Buffer.byteLength(value.toString(), "utf8");
      }
      case "string": {
        return Buffer.byteLength(value, "utf8");
      }
      case "symbol": {
        return 8 + Buffer.byteLength(value.description ?? "", "utf8");
      }
      case "function": {
        return 32;
      }
      case "object": {
        break;
      }
      default: {
        return 16;
      }
    }

    if (seen.has(value)) {
      return 8;
    }
    seen.add(value);

    if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer) {
      return value.byteLength;
    }
    if (value instanceof Date) {
      return 16;
    }
    if (value instanceof RegExp) {
      return 16 + Buffer.byteLength(value.source, "utf8") + value.flags.length;
    }
    if (Array.isArray(value)) {
      let bytes = 16;
      for (const item of value) {
        bytes += BoundedLruCache.#estimateValueBytes(item, seen);
      }
      return bytes;
    }
    if (value instanceof Map) {
      let bytes = 32;
      for (const [entryKey, entryValue] of value.entries()) {
        bytes +=
          BoundedLruCache.#estimateValueBytes(entryKey, seen) +
          BoundedLruCache.#estimateValueBytes(entryValue, seen);
      }
      return bytes;
    }
    if (value instanceof Set) {
      let bytes = 32;
      for (const entryValue of value.values()) {
        bytes += BoundedLruCache.#estimateValueBytes(entryValue, seen);
      }
      return bytes;
    }

    try {
      let bytes = 24;
      for (const [propKey, propVal] of Object.entries(value)) {
        bytes +=
          Buffer.byteLength(propKey, "utf8") + BoundedLruCache.#estimateValueBytes(propVal, seen);
      }
      return bytes;
    } catch {
      return 256;
    }
  }

  static #cloneIfPlain(value: unknown, seen: WeakMap<object, unknown>): unknown {
    if (typeof value !== "object" || value === null) {
      return value;
    }
    if (seen.has(value)) {
      return seen.get(value);
    }
    if (value instanceof Date) {
      const clonedDate = new Date(value);
      seen.set(value, clonedDate);
      return clonedDate;
    }
    if (Array.isArray(value)) {
      const cloned: unknown[] = [];
      seen.set(value, cloned);
      for (const item of value) {
        cloned.push(BoundedLruCache.#cloneIfPlain(item, seen));
      }
      return cloned;
    }
    const proto: unknown = Object.getPrototypeOf(value);
    if (proto === Object.prototype || proto === null) {
      const cloned: Record<string, unknown> = {};
      if (proto === null) {
        Object.setPrototypeOf(cloned, null);
      }
      seen.set(value, cloned);
      for (const [propKey, propVal] of Object.entries(value)) {
        cloned[propKey] = BoundedLruCache.#cloneIfPlain(propVal, seen);
      }
      return cloned;
    }
    return value;
  }
}
