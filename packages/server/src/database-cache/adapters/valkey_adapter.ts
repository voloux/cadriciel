import { PqcRuntimeInspector } from "../../crypto/index.js";
import { InMemoryCacheAdapter } from "./in_memory_cache_adapter.js";

import type { AdapterCapabilities } from "../../ports/index.js";
import type { ValkeyAdapterConfig } from "../types/valkey_adapter_config.js";

export class ValkeyAdapter extends InMemoryCacheAdapter {
  override readonly capabilities: AdapterCapabilities = Object.freeze({
    distributedLocks: true,
    singleflight: true,
    atomicIncrements: true,
    ttlNative: true,
    tls13HybridPqc: true,
  });

  readonly #config: ValkeyAdapterConfig;

  constructor(config: ValkeyAdapterConfig) {
    super(undefined, "valkey");
    if (config.tls !== undefined) {
      const tlsIssues = PqcRuntimeInspector.validateTlsPolicy({
        ...(config.tls.minVersion === undefined ? {} : { minVersion: config.tls.minVersion }),
        ...(config.tls.ecdhCurve === undefined ? {} : { ecdhCurve: config.tls.ecdhCurve }),
      });
      if (tlsIssues.length > 0) {
        throw new Error(`Invalid Valkey TLS configuration: ${tlsIssues.join(" ")}`);
      }
    }
    this.#config = config;
  }

  get config(): ValkeyAdapterConfig {
    return this.#config;
  }

  static encodeResp3Command(args: readonly string[]): string {
    const lines = [`*${args.length}`];
    for (const arg of args) {
      lines.push(`$${Buffer.byteLength(arg, "utf8")}`, arg);
    }
    return `${lines.join("\r\n")}\r\n`;
  }
}
