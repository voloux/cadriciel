import { InMemoryPqcCryptoAdapter, NodePqcCryptoAdapter } from "../../crypto/index.js";
import { HttpTransportAdapter } from "../adapters/http_transport_adapter.js";
import { InMemoryBrokerAdapter } from "../adapters/in_memory_broker_adapter.js";
import { InMemoryCacheAdapter } from "../adapters/in_memory_cache_adapter.js";
import { InMemoryDatabaseAdapter } from "../adapters/in_memory_database_adapter.js";
import { InMemoryTransportAdapter } from "../adapters/in_memory_transport_adapter.js";
import { NatsBrokerAdapter } from "../adapters/nats_broker_adapter.js";
import { PostgresAdapter } from "../adapters/postgres_adapter.js";
import { ValkeyAdapter } from "../adapters/valkey_adapter.js";

import type {
  CryptoProfileConfig,
  KmsPqcCryptoConfig,
  PqcSecurityMode,
} from "../../crypto/index.js";
import type { ClockPort } from "../../domain/index.js";
import type { AdapterRegistry } from "../types/adapter_registry.js";
import type { HttpTransportConfig } from "../types/http_transport_config.js";
import type { NatsBrokerConfig } from "../types/nats_broker_config.js";
import type { PoolConfig } from "../types/pool_config.js";
import type { PostgresAdapterConfig } from "../types/postgres_adapter_config.js";
import type { ValkeyAdapterConfig } from "../types/valkey_adapter_config.js";

export const standardAdapters: AdapterRegistry = (() => {
  const parser = {
    isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
      return typeof value === "object" && value !== null && !Array.isArray(value);
    },
    isSecretRef(value: unknown): value is { readonly secretPath: string } {
      return parser.isRecord(value) && typeof value["secretPath"] === "string";
    },
    isStringOrSecretRef(value: unknown): value is string | { readonly secretPath: string } {
      return typeof value === "string" || parser.isSecretRef(value);
    },
    isClockPort(value: unknown): value is ClockPort {
      return (
        parser.isRecord(value) &&
        typeof value["nowMs"] === "function" &&
        typeof value["monotonicMs"] === "function" &&
        typeof value["nowIso"] === "function"
      );
    },
    isQueryExecutor(
      value: unknown,
    ): value is (
      sql: string,
      params: readonly unknown[],
    ) => Promise<ReadonlyArray<Readonly<Record<string, unknown>>>> {
      return typeof value === "function";
    },
    isCommandExecutor(value: unknown): value is (command: readonly string[]) => Promise<unknown> {
      return typeof value === "function";
    },
    parseStringArray(value: unknown): readonly string[] | undefined {
      if (!Array.isArray(value)) {
        return undefined;
      }
      const items: string[] = [];
      for (const item of value) {
        if (typeof item === "string") {
          items.push(item);
        }
      }
      return items;
    },
    parseUrlOrRefArray(
      value: unknown,
    ): ReadonlyArray<string | { readonly secretPath: string }> | undefined {
      if (!Array.isArray(value)) {
        return undefined;
      }
      const items: Array<string | { readonly secretPath: string }> = [];
      for (const item of value) {
        if (parser.isStringOrSecretRef(item)) {
          items.push(item);
        }
      }
      return items;
    },
    parsePoolConfig(value: unknown): PoolConfig | undefined {
      if (!parser.isRecord(value)) {
        return undefined;
      }
      const min = typeof value["min"] === "number" ? value["min"] : 2;
      const max = typeof value["max"] === "number" ? value["max"] : 20;
      return {
        min,
        max,
        ...(typeof value["acquireTimeoutMs"] === "number"
          ? { acquireTimeoutMs: value["acquireTimeoutMs"] }
          : {}),
        ...(typeof value["idleTimeoutMs"] === "number"
          ? { idleTimeoutMs: value["idleTimeoutMs"] }
          : {}),
        ...(typeof value["maxLifetimeMs"] === "number"
          ? { maxLifetimeMs: value["maxLifetimeMs"] }
          : {}),
        ...(typeof value["healthProbeIntervalMs"] === "number"
          ? { healthProbeIntervalMs: value["healthProbeIntervalMs"] }
          : {}),
        ...(typeof value["leakDetectionThresholdMs"] === "number"
          ? { leakDetectionThresholdMs: value["leakDetectionThresholdMs"] }
          : {}),
      };
    },
    parseTlsMinVersion(value: unknown): "TLSv1.3" | undefined {
      if (value === undefined) {
        return undefined;
      }
      if (value === "TLSv1.3") {
        return "TLSv1.3";
      }
      const label = typeof value === "string" ? value : JSON.stringify(value);
      throw new Error(`Invalid TLS minVersion "${label}": must be "TLSv1.3".`);
    },
    parsePqcMode(value: unknown): PqcSecurityMode | undefined {
      if (value === "pqc-only" || value === "hybrid" || value === "pqc-preferred") {
        return value;
      }
      return undefined;
    },
    parseCryptoProfile(value: unknown): CryptoProfileConfig | undefined {
      if (!parser.isRecord(value)) {
        return undefined;
      }
      const alg = value["algorithm"];
      const algorithm =
        alg === "ML-DSA-44" ||
        alg === "ML-DSA-65" ||
        alg === "ML-DSA-87" ||
        alg === "SLH-DSA-SHA2-128s" ||
        alg === "SLH-DSA-SHA2-128f"
          ? alg
          : undefined;
      const rawKem = value["kem"];
      const kem =
        rawKem === "ML-KEM-512" || rawKem === "ML-KEM-768" || rawKem === "ML-KEM-1024"
          ? rawKem
          : undefined;
      const cipher = value["cipher"] === "AES-256-GCM" ? "AES-256-GCM" : undefined;
      const mode = parser.parsePqcMode(value["mode"]);
      return {
        ...(algorithm === undefined ? {} : { algorithm }),
        ...(kem === undefined ? {} : { kem }),
        ...(cipher === undefined ? {} : { cipher }),
        ...(mode === undefined ? {} : { mode }),
        ...(typeof value["rotationDays"] === "number"
          ? { rotationDays: value["rotationDays"] }
          : {}),
        ...(typeof value["opaqueFallbackThresholdBytes"] === "number"
          ? { opaqueFallbackThresholdBytes: value["opaqueFallbackThresholdBytes"] }
          : {}),
      };
    },
    buildPostgresConfig(cfg: Readonly<Record<string, unknown>>): PostgresAdapterConfig {
      const primaryUrl = parser.isStringOrSecretRef(cfg["primaryUrl"])
        ? cfg["primaryUrl"]
        : "postgres://localhost/app";
      const replicaUrls = parser.parseUrlOrRefArray(cfg["replicaUrls"]);
      const pool = parser.parsePoolConfig(cfg["pool"]);
      const rawTls = parser.isRecord(cfg["tls"]) ? cfg["tls"] : undefined;
      let tls: PostgresAdapterConfig["tls"];
      if (rawTls !== undefined) {
        const minVersion = parser.parseTlsMinVersion(rawTls["minVersion"]);
        const keyExchangeGroups = parser.parseStringArray(rawTls["keyExchangeGroups"]);
        tls = {
          ...(minVersion === undefined ? {} : { minVersion }),
          ...(typeof rawTls["preferHybridPqc"] === "boolean"
            ? { preferHybridPqc: rawTls["preferHybridPqc"] }
            : {}),
          ...(typeof rawTls["ecdhCurve"] === "string" ? { ecdhCurve: rawTls["ecdhCurve"] } : {}),
          ...(keyExchangeGroups === undefined ? {} : { keyExchangeGroups }),
        };
      }
      const rawMigrations = parser.isRecord(cfg["migrations"]) ? cfg["migrations"] : undefined;
      const migrations =
        rawMigrations === undefined
          ? undefined
          : {
              ...(typeof rawMigrations["verifyChecksumsOnBoot"] === "boolean"
                ? { verifyChecksumsOnBoot: rawMigrations["verifyChecksumsOnBoot"] }
                : {}),
              ...(typeof rawMigrations["blockOnDrift"] === "boolean"
                ? { blockOnDrift: rawMigrations["blockOnDrift"] }
                : {}),
            };
      const authMode =
        cfg["authMode"] === "password" || cfg["authMode"] === "iam" ? cfg["authMode"] : undefined;
      return {
        primaryUrl,
        ...(replicaUrls === undefined ? {} : { replicaUrls }),
        ...(typeof cfg["maxReplicaLagMs"] === "number"
          ? { maxReplicaLagMs: cfg["maxReplicaLagMs"] }
          : {}),
        ...(pool === undefined ? {} : { pool }),
        ...(tls === undefined ? {} : { tls }),
        ...(migrations === undefined ? {} : { migrations }),
        ...(typeof cfg["slowQueryThresholdMs"] === "number"
          ? { slowQueryThresholdMs: cfg["slowQueryThresholdMs"] }
          : {}),
        ...(authMode === undefined ? {} : { authMode }),
        ...(parser.isClockPort(cfg["clock"]) ? { clock: cfg["clock"] } : {}),
        ...(typeof cfg["maxCompiledQueryHistory"] === "number"
          ? { maxCompiledQueryHistory: cfg["maxCompiledQueryHistory"] }
          : {}),
        ...(parser.isQueryExecutor(cfg["queryExecutor"])
          ? { queryExecutor: cfg["queryExecutor"] }
          : {}),
      };
    },
    buildValkeyConfig(cfg: Readonly<Record<string, unknown>>): ValkeyAdapterConfig {
      const parsedNodes = parser.parseUrlOrRefArray(cfg["nodes"]);
      const nodes =
        parsedNodes !== undefined && parsedNodes.length > 0
          ? parsedNodes
          : ["valkey://localhost:6379"];
      const rawTls = parser.isRecord(cfg["tls"]) ? cfg["tls"] : undefined;
      let tls: ValkeyAdapterConfig["tls"];
      if (rawTls !== undefined) {
        const minVersion = parser.parseTlsMinVersion(rawTls["minVersion"]);
        const keyExchangeGroups = parser.parseStringArray(rawTls["keyExchangeGroups"]);
        tls = {
          ...(minVersion === undefined ? {} : { minVersion }),
          ...(typeof rawTls["preferHybridPqc"] === "boolean"
            ? { preferHybridPqc: rawTls["preferHybridPqc"] }
            : {}),
          ...(typeof rawTls["ecdhCurve"] === "string" ? { ecdhCurve: rawTls["ecdhCurve"] } : {}),
          ...(keyExchangeGroups === undefined ? {} : { keyExchangeGroups }),
        };
      }
      return {
        nodes,
        ...(tls === undefined ? {} : { tls }),
        ...(typeof cfg["singleflight"] === "boolean" ? { singleflight: cfg["singleflight"] } : {}),
        ...(typeof cfg["ttlJitterPercent"] === "number"
          ? { ttlJitterPercent: cfg["ttlJitterPercent"] }
          : {}),
        ...(typeof cfg["keyPrefix"] === "string" ? { keyPrefix: cfg["keyPrefix"] } : {}),
        ...(parser.isClockPort(cfg["clock"]) ? { clock: cfg["clock"] } : {}),
        ...(parser.isCommandExecutor(cfg["commandExecutor"])
          ? { commandExecutor: cfg["commandExecutor"] }
          : {}),
      };
    },
    buildNatsConfig(cfg: Readonly<Record<string, unknown>>): NatsBrokerConfig {
      const parsedServers = parser.parseUrlOrRefArray(cfg["servers"]);
      const servers =
        parsedServers !== undefined && parsedServers.length > 0
          ? parsedServers
          : ["nats://localhost:4222"];
      const rawRelay = parser.isRecord(cfg["outboxRelay"]) ? cfg["outboxRelay"] : undefined;
      const outboxRelay =
        rawRelay === undefined
          ? undefined
          : {
              ...(typeof rawRelay["pollIntervalMs"] === "number"
                ? { pollIntervalMs: rawRelay["pollIntervalMs"] }
                : {}),
              ...(typeof rawRelay["batchSize"] === "number"
                ? { batchSize: rawRelay["batchSize"] }
                : {}),
              ...(typeof rawRelay["maxAttempts"] === "number"
                ? { maxAttempts: rawRelay["maxAttempts"] }
                : {}),
            };
      const rawTls = parser.isRecord(cfg["tls"]) ? cfg["tls"] : undefined;
      let tls: NatsBrokerConfig["tls"];
      if (rawTls !== undefined) {
        const minVersion = parser.parseTlsMinVersion(rawTls["minVersion"]);
        const keyExchangeGroups = parser.parseStringArray(rawTls["keyExchangeGroups"]);
        tls = {
          ...(minVersion === undefined ? {} : { minVersion }),
          ...(typeof rawTls["preferHybridPqc"] === "boolean"
            ? { preferHybridPqc: rawTls["preferHybridPqc"] }
            : {}),
          ...(typeof rawTls["ecdhCurve"] === "string" ? { ecdhCurve: rawTls["ecdhCurve"] } : {}),
          ...(keyExchangeGroups === undefined ? {} : { keyExchangeGroups }),
        };
      }
      return {
        servers,
        ...(typeof cfg["subjectPrefix"] === "string"
          ? { subjectPrefix: cfg["subjectPrefix"] }
          : {}),
        ...(outboxRelay === undefined ? {} : { outboxRelay }),
        ...(tls === undefined ? {} : { tls }),
      };
    },
    buildHttpConfig(cfg: Readonly<Record<string, unknown>>): HttpTransportConfig {
      const rawTls = parser.isRecord(cfg["tls"]) ? cfg["tls"] : undefined;
      let tls: HttpTransportConfig["tls"];
      if (rawTls !== undefined) {
        const minVersion = parser.parseTlsMinVersion(rawTls["minVersion"]) ?? "TLSv1.3";
        const keyExchangeGroups = parser.parseStringArray(rawTls["keyExchangeGroups"]);
        tls = {
          minVersion,
          ...(keyExchangeGroups === undefined ? {} : { keyExchangeGroups }),
          ...(typeof rawTls["ecdhCurve"] === "string" ? { ecdhCurve: rawTls["ecdhCurve"] } : {}),
          ...(typeof rawTls["certPem"] === "string" ? { certPem: rawTls["certPem"] } : {}),
          ...(typeof rawTls["keyPem"] === "string" ? { keyPem: rawTls["keyPem"] } : {}),
          ...(parser.isSecretRef(rawTls["certRef"]) ? { certRef: rawTls["certRef"] } : {}),
          ...(parser.isSecretRef(rawTls["keyRef"]) ? { keyRef: rawTls["keyRef"] } : {}),
        };
      }
      const rawLimits = parser.isRecord(cfg["limits"]) ? cfg["limits"] : undefined;
      const limits =
        rawLimits === undefined
          ? undefined
          : {
              ...(typeof rawLimits["maxBodyBytes"] === "number"
                ? { maxBodyBytes: rawLimits["maxBodyBytes"] }
                : {}),
              ...(typeof rawLimits["maxHeaderBytes"] === "number"
                ? { maxHeaderBytes: rawLimits["maxHeaderBytes"] }
                : {}),
              ...(typeof rawLimits["maxConcurrency"] === "number"
                ? { maxConcurrency: rawLimits["maxConcurrency"] }
                : {}),
              ...(typeof rawLimits["maxWebSocketPayloadBytes"] === "number"
                ? { maxWebSocketPayloadBytes: rawLimits["maxWebSocketPayloadBytes"] }
                : {}),
              ...(typeof rawLimits["maxRequestsPerSocket"] === "number"
                ? { maxRequestsPerSocket: rawLimits["maxRequestsPerSocket"] }
                : {}),
            };
      const rawTimeouts = parser.isRecord(cfg["timeouts"]) ? cfg["timeouts"] : undefined;
      const timeouts =
        rawTimeouts === undefined
          ? undefined
          : {
              ...(typeof rawTimeouts["headersTimeoutMs"] === "number"
                ? { headersTimeoutMs: rawTimeouts["headersTimeoutMs"] }
                : {}),
              ...(typeof rawTimeouts["requestTimeoutMs"] === "number"
                ? { requestTimeoutMs: rawTimeouts["requestTimeoutMs"] }
                : {}),
              ...(typeof rawTimeouts["keepAliveTimeoutMs"] === "number"
                ? { keepAliveTimeoutMs: rawTimeouts["keepAliveTimeoutMs"] }
                : {}),
            };
      const allowedWsOrigins = parser.parseStringArray(cfg["allowedWsOrigins"]);
      return {
        ...(typeof cfg["host"] === "string" ? { host: cfg["host"] } : {}),
        port: typeof cfg["port"] === "number" ? cfg["port"] : 0,
        ...(typeof cfg["http2"] === "boolean" ? { http2: cfg["http2"] } : {}),
        ...(tls === undefined ? {} : { tls }),
        ...(limits === undefined ? {} : { limits }),
        ...(timeouts === undefined ? {} : { timeouts }),
        ...(typeof cfg["headersTimeoutMs"] === "number"
          ? { headersTimeoutMs: cfg["headersTimeoutMs"] }
          : {}),
        ...(typeof cfg["requestTimeoutMs"] === "number"
          ? { requestTimeoutMs: cfg["requestTimeoutMs"] }
          : {}),
        ...(typeof cfg["keepAliveTimeoutMs"] === "number"
          ? { keepAliveTimeoutMs: cfg["keepAliveTimeoutMs"] }
          : {}),
        ...(typeof cfg["maxRequestsPerSocket"] === "number"
          ? { maxRequestsPerSocket: cfg["maxRequestsPerSocket"] }
          : {}),
        ...(typeof cfg["maxWebSocketPayloadBytes"] === "number"
          ? { maxWebSocketPayloadBytes: cfg["maxWebSocketPayloadBytes"] }
          : {}),
        ...(allowedWsOrigins === undefined ? {} : { allowedWsOrigins }),
        ...(typeof cfg["sseHeartbeatMs"] === "number"
          ? { sseHeartbeatMs: cfg["sseHeartbeatMs"] }
          : {}),
      };
    },
    buildKmsPqcConfig(cfg: Readonly<Record<string, unknown>>): KmsPqcCryptoConfig {
      const rawBackend = cfg["kmsBackend"];
      const kmsBackend =
        rawBackend === "aws-kms" ||
        rawBackend === "gcp-kms" ||
        rawBackend === "azure-key-vault" ||
        rawBackend === "vault" ||
        rawBackend === "pkcs11-hsm" ||
        rawBackend === "local"
          ? rawBackend
          : "local";
      const rootKeyId = parser.isStringOrSecretRef(cfg["rootKeyId"])
        ? cfg["rootKeyId"]
        : "local-root-key";
      const mode = parser.parsePqcMode(cfg["mode"]);
      const rawDekCache = parser.isRecord(cfg["dekCache"]) ? cfg["dekCache"] : undefined;
      let dekCache: KmsPqcCryptoConfig["dekCache"];
      if (rawDekCache !== undefined) {
        let envelopeVersion: 1 | 2 | undefined;
        if (rawDekCache["envelopeVersion"] === 1) {
          envelopeVersion = 1;
        } else if (rawDekCache["envelopeVersion"] === 2) {
          envelopeVersion = 2;
        }
        dekCache = {
          ...(typeof rawDekCache["maxEntries"] === "number"
            ? { maxEntries: rawDekCache["maxEntries"] }
            : {}),
          ...(typeof rawDekCache["ttlMs"] === "number" ? { ttlMs: rawDekCache["ttlMs"] } : {}),
          ...(typeof rawDekCache["maxEncryptionsPerDek"] === "number"
            ? { maxEncryptionsPerDek: rawDekCache["maxEncryptionsPerDek"] }
            : {}),
          ...(envelopeVersion === undefined ? {} : { envelopeVersion }),
        };
      }
      const rawBlind = parser.isRecord(cfg["blindIndex"]) ? cfg["blindIndex"] : undefined;
      let blindIndex: KmsPqcCryptoConfig["blindIndex"];
      if (rawBlind !== undefined) {
        let normalization: "NFC" | "NFKC" | "none" | undefined;
        if (
          rawBlind["normalization"] === "NFC" ||
          rawBlind["normalization"] === "NFKC" ||
          rawBlind["normalization"] === "none"
        ) {
          normalization = rawBlind["normalization"];
        }
        blindIndex = {
          ...(normalization === undefined ? {} : { normalization }),
          ...(typeof rawBlind["caseFolding"] === "boolean"
            ? { caseFolding: rawBlind["caseFolding"] }
            : {}),
        };
      }
      const rawProfiles = parser.isRecord(cfg["profiles"]) ? cfg["profiles"] : {};
      const tokenSigning = parser.parseCryptoProfile(rawProfiles["tokenSigning"]);
      const auditSigning = parser.parseCryptoProfile(rawProfiles["auditSigning"]);
      const fieldEncryption = parser.parseCryptoProfile(rawProfiles["fieldEncryption"]);
      const blindProfile = parser.parseCryptoProfile(rawProfiles["blindIndex"]);
      return {
        kmsBackend,
        rootKeyId,
        ...(mode === undefined ? {} : { mode }),
        ...(typeof cfg["allowNode22Shim"] === "boolean"
          ? { allowNode22Shim: cfg["allowNode22Shim"] }
          : {}),
        ...(typeof cfg["maxRetainedKeyVersions"] === "number"
          ? { maxRetainedKeyVersions: cfg["maxRetainedKeyVersions"] }
          : {}),
        ...(dekCache === undefined ? {} : { dekCache }),
        ...(blindIndex === undefined ? {} : { blindIndex }),
        profiles: {
          ...(tokenSigning === undefined ? {} : { tokenSigning }),
          ...(auditSigning === undefined ? {} : { auditSigning }),
          ...(fieldEncryption === undefined ? {} : { fieldEncryption }),
          ...(blindProfile === undefined ? {} : { blindIndex: blindProfile }),
        },
      };
    },
  };

  return Object.freeze({
    database: {
      postgres: (cfg: Readonly<Record<string, unknown>>) =>
        new PostgresAdapter(parser.buildPostgresConfig(cfg)),
      memory: () => new InMemoryDatabaseAdapter(),
    },
    cache: {
      valkey: (cfg: Readonly<Record<string, unknown>>) =>
        new ValkeyAdapter(parser.buildValkeyConfig(cfg)),
      memory: () => new InMemoryCacheAdapter(),
    },
    broker: {
      nats: (cfg: Readonly<Record<string, unknown>>) =>
        new NatsBrokerAdapter(parser.buildNatsConfig(cfg)),
      memory: () => new InMemoryBrokerAdapter(),
    },
    crypto: {
      "kms-pqc": (cfg: Readonly<Record<string, unknown>>) =>
        new NodePqcCryptoAdapter(parser.buildKmsPqcConfig(cfg)),
      memory: () => new InMemoryPqcCryptoAdapter(),
    },
    transport: {
      http: (cfg: Readonly<Record<string, unknown>>) =>
        new HttpTransportAdapter(parser.buildHttpConfig(cfg)),
      memory: () => new InMemoryTransportAdapter(),
    },
  });
})();
