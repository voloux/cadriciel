import { PqcRuntimeInspector } from "../../crypto/index.js";
import { SystemClock } from "../../domain/index.js";
import { ConnectionPoolManager } from "../pooling/connection_pool_manager.js";
import { ReplicaFailoverRouter } from "../pooling/replica_failover_router.js";
import { DriverTelemetryScrubber } from "../telemetry/driver_telemetry_scrubber.js";
import { InMemoryDatabaseAdapter } from "./in_memory_database_adapter.js";

import type { AdapterCapabilities, QueryOptions } from "../../ports/index.js";
import type { PostgresAdapterConfig } from "../types/postgres_adapter_config.js";

export class PostgresAdapter extends InMemoryDatabaseAdapter {
  override readonly capabilities: AdapterCapabilities = Object.freeze({
    acidTransactions: true,
    savepoints: true,
    advisoryLocks: true,
    fullTextSearch: true,
    vectorSearch: false,
    atomicIncrements: true,
    ttlNative: false,
    outboxCdc: true,
    tls13HybridPqc: true,
  });

  readonly #config: PostgresAdapterConfig;
  readonly #pool: ConnectionPoolManager<{
    readonly id: number;
    readonly credentialVersion: number;
  }>;
  readonly #failover: ReplicaFailoverRouter;
  readonly #compiledQueries: Array<{
    readonly sql: string;
    readonly scrubbedSql: string;
    readonly paramCount: number;
  }> = [];
  #connSeq = 0;

  constructor(config: PostgresAdapterConfig) {
    super("postgres");
    if (config.tls !== undefined) {
      const tlsIssues = PqcRuntimeInspector.validateTlsPolicy({
        ...(config.tls.minVersion === undefined ? {} : { minVersion: config.tls.minVersion }),
        ...(config.tls.ecdhCurve === undefined ? {} : { ecdhCurve: config.tls.ecdhCurve }),
      });
      if (tlsIssues.length > 0) {
        throw new Error(`Invalid Postgres TLS configuration: ${tlsIssues.join(" ")}`);
      }
    }
    this.#config = config;
    const primaryUrl =
      typeof config.primaryUrl === "string" ? config.primaryUrl : config.primaryUrl.secretPath;
    const replicaUrls = (config.replicaUrls ?? []).map((item) =>
      typeof item === "string" ? item : item.secretPath,
    );
    this.#failover = new ReplicaFailoverRouter({
      primaryUrl,
      replicaUrls,
      ...(config.maxReplicaLagMs === undefined ? {} : { maxReplicaLagMs: config.maxReplicaLagMs }),
    });
    this.#pool = new ConnectionPoolManager({
      config: config.pool ?? { min: 2, max: 20, acquireTimeoutMs: 3000 },
      clock: new SystemClock(),
      createConnection: async (credentialVersion) => {
        await Promise.resolve();
        this.#connSeq += 1;
        return { id: this.#connSeq, credentialVersion };
      },
      destroyConnection: async () => {
        await Promise.resolve();
      },
    });
  }

  get config(): PostgresAdapterConfig {
    return this.#config;
  }

  get pool(): ConnectionPoolManager<{ readonly id: number; readonly credentialVersion: number }> {
    return this.#pool;
  }

  get failover(): ReplicaFailoverRouter {
    return this.#failover;
  }

  compileSelectSql(
    collection: string,
    options?: QueryOptions<Readonly<Record<string, unknown>>> & { readonly tenantId?: string },
  ): { readonly sql: string; readonly params: readonly unknown[]; readonly scrubbedSql: string } {
    const safeTable = PostgresAdapter.#sanitizeIdentifier(collection);
    const clauses: string[] = [];
    const params: unknown[] = [];

    if (options?.tenantId !== undefined) {
      params.push(options.tenantId);
      clauses.push(`"tenant_id" = $${params.length}`);
    }
    if (options?.includeDeleted !== true) {
      clauses.push(`"deleted_at" IS NULL`);
    }
    for (const [key, value] of Object.entries(options?.where ?? {})) {
      if (value === undefined) {
        continue;
      }
      const col = PostgresAdapter.#sanitizeIdentifier(key);
      params.push(value);
      clauses.push(`"${col}" = $${params.length}`);
    }

    const whereClause = clauses.length > 0 ? ` WHERE ${clauses.join(" AND ")}` : "";
    const limitClause =
      options?.limit === undefined ? "" : ` LIMIT ${Math.max(1, Math.floor(options.limit))}`;
    const sql = `SELECT * FROM "${safeTable}"${whereClause}${limitClause}`;
    const scrubbedSql = DriverTelemetryScrubber.scrubSql(sql);
    this.#compiledQueries.push({ sql, scrubbedSql, paramCount: params.length });
    return { sql, params, scrubbedSql };
  }

  getCompiledQueries(): ReadonlyArray<{
    readonly sql: string;
    readonly scrubbedSql: string;
    readonly paramCount: number;
  }> {
    return [...this.#compiledQueries];
  }

  override async dispose(): Promise<void> {
    await this.#pool.dispose();
    await super.dispose();
  }

  static #sanitizeIdentifier(raw: string): string {
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(raw)) {
      throw new TypeError(`Unsafe SQL identifier "${raw}" rejected.`);
    }
    return raw;
  }
}
