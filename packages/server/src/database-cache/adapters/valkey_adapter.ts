import { PqcRuntimeInspector } from "../../crypto/index.js";
import { InMemoryCacheAdapter } from "./in_memory_cache_adapter.js";

import type { ClockPort } from "../../domain/index.js";
import type { AdapterCapabilities, LockHandle } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { ValkeyAdapterConfig } from "../types/valkey_adapter_config.js";

export class ValkeyAdapter extends InMemoryCacheAdapter {
  static readonly #RELEASE_LOCK_LUA = [
    'if redis.call("GET", KEYS[1]) == ARGV[1] then',
    '  return redis.call("DEL", KEYS[1])',
    "else",
    "  return 0",
    "end",
  ].join("\n");

  static readonly #RENEW_LOCK_LUA = [
    'if redis.call("GET", KEYS[1]) == ARGV[1] then',
    '  return redis.call("PEXPIRE", KEYS[1], ARGV[2])',
    "else",
    "  return 0",
    "end",
  ].join("\n");

  override readonly capabilities: AdapterCapabilities = Object.freeze({
    distributedLocks: true,
    singleflight: true,
    atomicIncrements: true,
    ttlNative: true,
    tls13HybridPqc: true,
  });

  readonly #config: ValkeyAdapterConfig;
  readonly #keyPrefix: string;

  constructor(config: ValkeyAdapterConfig, clock?: ClockPort) {
    super(clock ?? config.clock, "valkey");
    if (config.tls !== undefined) {
      const tlsIssues = PqcRuntimeInspector.validateTlsPolicy({
        ...(config.tls.minVersion === undefined ? {} : { minVersion: config.tls.minVersion }),
        ...(config.tls.ecdhCurve === undefined ? {} : { ecdhCurve: config.tls.ecdhCurve }),
        ...(config.tls.keyExchangeGroups === undefined
          ? {}
          : { keyExchangeGroups: config.tls.keyExchangeGroups }),
      });
      if (tlsIssues.length > 0) {
        throw new Error(`Invalid Valkey TLS configuration: ${tlsIssues.join(" ")}`);
      }
    }
    this.#config = config;
    this.#keyPrefix = config.keyPrefix ?? "";
  }

  get config(): ValkeyAdapterConfig {
    return this.#config;
  }

  override async get<TValue = unknown>(
    key: string,
    options?: { readonly signal?: AbortSignal | undefined },
  ): Promise<Result<TValue | null, PlatformFault>> {
    return super.get<TValue>(this.#prefixKey(key), options);
  }

  override async set(
    key: string,
    value: unknown,
    options?: {
      readonly ttlMs?: number;
      readonly tags?: readonly string[];
      readonly signal?: AbortSignal | undefined;
    },
  ): Promise<Result<void, PlatformFault>> {
    return super.set(this.#prefixKey(key), value, options);
  }

  override async delete(
    key: string,
    options?: { readonly signal?: AbortSignal | undefined },
  ): Promise<Result<boolean, PlatformFault>> {
    return super.delete(this.#prefixKey(key), options);
  }

  override async deleteByPattern(
    pattern: string,
    options?: { readonly signal?: AbortSignal | undefined },
  ): Promise<Result<number, PlatformFault>> {
    return super.deleteByPattern(this.#prefixKey(pattern), options);
  }

  override async increment(
    key: string,
    options?: {
      readonly delta?: number;
      readonly windowMs?: number;
      readonly signal?: AbortSignal | undefined;
    },
  ): Promise<Result<number, PlatformFault>> {
    return super.increment(this.#prefixKey(key), options);
  }

  override async acquire(
    resourceKey: string,
    options: {
      readonly ownerId: string;
      readonly ttlMs: number;
      readonly signal?: AbortSignal | undefined;
    },
  ): Promise<Result<LockHandle | null, PlatformFault>> {
    const res = await super.acquire(this.#prefixKey(resourceKey), options);
    if (!res.ok || res.value === null || this.#keyPrefix.length === 0) {
      return res;
    }
    const inner = res.value;
    const wrapped: LockHandle = {
      resourceKey,
      ownerId: inner.ownerId,
      fencingToken: inner.fencingToken,
      get expiresAtMonotonicMs(): number {
        return inner.expiresAtMonotonicMs;
      },
      renew: async (ttlMs?: number) => inner.renew(ttlMs),
      release: async () => inner.release(),
    };
    return { ok: true, value: wrapped };
  }

  override async getCurrentFencingToken(
    resourceKey: string,
    options?: { readonly signal?: AbortSignal | undefined },
  ): Promise<Result<number, PlatformFault>> {
    return super.getCurrentFencingToken(this.#prefixKey(resourceKey), options);
  }

  buildLockReleaseScript(
    resourceKey: string,
    ownerId: string,
    fencingToken: number,
  ): {
    readonly script: string;
    readonly keys: readonly [string];
    readonly args: readonly [string];
  } {
    return ValkeyAdapter.buildLockReleaseScript(
      this.#prefixKey(resourceKey),
      ownerId,
      fencingToken,
    );
  }

  buildLockRenewScript(
    resourceKey: string,
    ownerId: string,
    fencingToken: number,
    ttlMs: number,
  ): {
    readonly script: string;
    readonly keys: readonly [string];
    readonly args: readonly [string, string];
  } {
    return ValkeyAdapter.buildLockRenewScript(
      this.#prefixKey(resourceKey),
      ownerId,
      fencingToken,
      ttlMs,
    );
  }

  static buildLockReleaseScript(
    resourceKey: string,
    ownerId: string,
    fencingToken: number,
  ): {
    readonly script: string;
    readonly keys: readonly [string];
    readonly args: readonly [string];
  } {
    if (!Number.isFinite(fencingToken)) {
      throw new RangeError("fencingToken must be a finite number.");
    }
    return {
      script: ValkeyAdapter.#RELEASE_LOCK_LUA,
      keys: [resourceKey],
      args: [`${ownerId}:${fencingToken}`],
    };
  }

  static buildLockRenewScript(
    resourceKey: string,
    ownerId: string,
    fencingToken: number,
    ttlMs: number,
  ): {
    readonly script: string;
    readonly keys: readonly [string];
    readonly args: readonly [string, string];
  } {
    if (!Number.isFinite(fencingToken)) {
      throw new RangeError("fencingToken must be a finite number.");
    }
    if (!Number.isFinite(ttlMs) || ttlMs <= 0) {
      throw new RangeError("Lock renewal ttlMs must be a positive finite number.");
    }
    return {
      script: ValkeyAdapter.#RENEW_LOCK_LUA,
      keys: [resourceKey],
      args: [`${ownerId}:${fencingToken}`, String(Math.floor(ttlMs))],
    };
  }

  static encodeResp3Command(args: ReadonlyArray<string | Uint8Array>): string {
    if (args.length === 0) {
      throw new RangeError("RESP3 command must contain at least one argument.");
    }
    const lines = [`*${args.length}`];
    for (const arg of args) {
      if (typeof arg === "string") {
        lines.push(`$${Buffer.byteLength(arg, "utf8")}`, arg);
      } else {
        const buf = Buffer.from(arg.buffer, arg.byteOffset, arg.byteLength);
        lines.push(`$${buf.byteLength}`, buf.toString("utf8"));
      }
    }
    return `${lines.join("\r\n")}\r\n`;
  }

  static encodeResp3CommandBytes(args: ReadonlyArray<string | Uint8Array>): Uint8Array {
    if (args.length === 0) {
      throw new RangeError("RESP3 command must contain at least one argument.");
    }
    const crlf = Buffer.from("\r\n", "ascii");
    const chunks: Buffer[] = [Buffer.from(`*${args.length}\r\n`, "ascii")];
    for (const arg of args) {
      const payload =
        typeof arg === "string"
          ? Buffer.from(arg, "utf8")
          : Buffer.from(arg.buffer, arg.byteOffset, arg.byteLength);
      chunks.push(Buffer.from(`$${payload.byteLength}\r\n`, "ascii"), payload, crlf);
    }
    return new Uint8Array(Buffer.concat(chunks));
  }

  #prefixKey(key: string): string {
    return this.#keyPrefix.length === 0 ? key : `${this.#keyPrefix}${key}`;
  }
}
