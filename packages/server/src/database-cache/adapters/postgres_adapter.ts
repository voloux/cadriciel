import { PqcRuntimeInspector } from "../../crypto/index.js";
import { SystemClock } from "../../domain/index.js";
import { ConnectionPoolManager } from "../pooling/connection_pool_manager.js";
import { ReplicaFailoverRouter } from "../pooling/replica_failover_router.js";
import { DriverTelemetryScrubber } from "../telemetry/driver_telemetry_scrubber.js";
import { InMemoryDatabaseAdapter } from "./in_memory_database_adapter.js";

import type { ClockPort } from "../../domain/index.js";
import type { AdapterCapabilities, QueryOptions, QueryRangeOperator } from "../../ports/index.js";
import type { PostgresAdapterConfig } from "../types/postgres_adapter_config.js";

export class PostgresAdapter extends InMemoryDatabaseAdapter {
  static readonly #MAX_IDENTIFIER_BYTES = 63;
  static readonly #IDENT_PART_REGEX = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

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
  readonly #maxCompiledQueries: number;
  readonly #compiledQueries: Array<{
    readonly sql: string;
    readonly scrubbedSql: string;
    readonly paramCount: number;
  }> = [];
  #connSeq = 0;

  constructor(config: PostgresAdapterConfig, clock?: ClockPort) {
    super("postgres");
    if (config.tls !== undefined) {
      const tlsIssues = PqcRuntimeInspector.validateTlsPolicy({
        ...(config.tls.minVersion === undefined ? {} : { minVersion: config.tls.minVersion }),
        ...(config.tls.ecdhCurve === undefined ? {} : { ecdhCurve: config.tls.ecdhCurve }),
        ...(config.tls.keyExchangeGroups === undefined
          ? {}
          : { keyExchangeGroups: config.tls.keyExchangeGroups }),
      });
      if (tlsIssues.length > 0) {
        throw new Error(`Invalid Postgres TLS configuration: ${tlsIssues.join(" ")}`);
      }
    }
    this.#config = config;
    const effectiveClock = clock ?? config.clock ?? new SystemClock();
    this.#maxCompiledQueries =
      config.maxCompiledQueryHistory !== undefined &&
      Number.isFinite(config.maxCompiledQueryHistory) &&
      config.maxCompiledQueryHistory > 0
        ? Math.floor(config.maxCompiledQueryHistory)
        : 1000;

    const primaryUrl =
      typeof config.primaryUrl === "string" ? config.primaryUrl : config.primaryUrl.secretPath;
    const replicaUrls = (config.replicaUrls ?? []).map((item) =>
      typeof item === "string" ? item : item.secretPath,
    );
    this.#failover = new ReplicaFailoverRouter({
      primaryUrl,
      replicaUrls,
      clock: effectiveClock,
      ...(config.maxReplicaLagMs === undefined ? {} : { maxReplicaLagMs: config.maxReplicaLagMs }),
    });
    this.#pool = new ConnectionPoolManager({
      config: config.pool ?? { min: 2, max: 20, acquireTimeoutMs: 3000 },
      clock: effectiveClock,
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

  override getReplicaLagMs(): number {
    return this.#failover.getMaxObservedLagMs();
  }

  compileSelectSql(
    collection: string,
    options?: QueryOptions<Readonly<Record<string, unknown>>> & { readonly tenantId?: string },
  ): { readonly sql: string; readonly params: readonly unknown[]; readonly scrubbedSql: string } {
    const safeTable = PostgresAdapter.#quoteTableIdentifier(collection);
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
      const col = PostgresAdapter.#sanitizeColumnIdentifier(key);
      if (value === null) {
        clauses.push(`"${col}" IS NULL`);
      } else if (PostgresAdapter.#isRangeOp(value)) {
        PostgresAdapter.#appendRangeClauses(col, value, clauses, params);
      } else {
        params.push(value);
        clauses.push(`"${col}" = $${params.length}`);
      }
    }

    const whereClause = clauses.length > 0 ? ` WHERE ${clauses.join(" AND ")}` : "";

    let orderClause = "";
    if (options?.orderBy !== undefined) {
      const orderCol = PostgresAdapter.#sanitizeColumnIdentifier(options.orderBy.field);
      const dir = options.orderBy.direction === "desc" ? "DESC" : "ASC";
      orderClause = ` ORDER BY "${orderCol}" ${dir}`;
    }

    let limitClause = "";
    if (options?.limit !== undefined) {
      if (!Number.isFinite(options.limit) || options.limit < 0) {
        throw new RangeError("SQL LIMIT must be a non-negative finite number.");
      }
      params.push(Math.floor(options.limit));
      limitClause = ` LIMIT $${params.length}`;
    }

    let offsetClause = "";
    if (options?.cursor !== undefined) {
      if (!/^\d+$/.test(options.cursor)) {
        throw new TypeError("SQL pagination cursor must be a non-negative integer string.");
      }
      params.push(Number.parseInt(options.cursor, 10));
      offsetClause = ` OFFSET $${params.length}`;
    }

    const sql = `SELECT * FROM ${safeTable}${whereClause}${orderClause}${limitClause}${offsetClause}`;
    return this.#recordCompiled(sql, params);
  }

  compileInsertSql(
    collection: string,
    record: Readonly<Record<string, unknown>>,
  ): { readonly sql: string; readonly params: readonly unknown[]; readonly scrubbedSql: string } {
    const safeTable = PostgresAdapter.#quoteTableIdentifier(collection);
    const cols: string[] = [];
    const placeholders: string[] = [];
    const params: unknown[] = [];

    for (const [key, value] of Object.entries(record)) {
      if (value === undefined) {
        continue;
      }
      const col = PostgresAdapter.#sanitizeColumnIdentifier(key);
      cols.push(`"${col}"`);
      params.push(value);
      placeholders.push(`$${params.length}`);
    }

    if (cols.length === 0) {
      throw new TypeError("INSERT record must contain at least one defined column.");
    }

    const sql = `INSERT INTO ${safeTable} (${cols.join(", ")}) VALUES (${placeholders.join(", ")}) RETURNING *`;
    return this.#recordCompiled(sql, params);
  }

  compileUpdateSql(
    collection: string,
    id: string,
    patch: Readonly<Record<string, unknown>>,
    options?: { readonly tenantId?: string; readonly expectedVersion?: number },
  ): { readonly sql: string; readonly params: readonly unknown[]; readonly scrubbedSql: string } {
    const safeTable = PostgresAdapter.#quoteTableIdentifier(collection);
    const setClauses: string[] = [];
    const params: unknown[] = [];

    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined || key === "id") {
        continue;
      }
      if (
        key === "tenantId" ||
        key === "tenant_id" ||
        key === "deletedAt" ||
        key === "deleted_at"
      ) {
        throw new TypeError(`Cannot mutate immutable column "${key}" in compileUpdateSql().`);
      }
      const col = PostgresAdapter.#sanitizeColumnIdentifier(key);
      params.push(value);
      setClauses.push(`"${col}" = $${params.length}`);
    }

    if (setClauses.length === 0) {
      throw new TypeError("UPDATE patch must contain at least one mutable column.");
    }

    const whereClauses: string[] = [];
    params.push(id);
    whereClauses.push(`"id" = $${params.length}`);
    whereClauses.push(`"deleted_at" IS NULL`);

    if (options?.tenantId !== undefined) {
      params.push(options.tenantId);
      whereClauses.push(`"tenant_id" = $${params.length}`);
    }
    if (options?.expectedVersion !== undefined) {
      if (!Number.isFinite(options.expectedVersion)) {
        throw new RangeError("expectedVersion must be a finite number.");
      }
      params.push(options.expectedVersion);
      whereClauses.push(`"version" = $${params.length}`);
    }

    const sql = `UPDATE ${safeTable} SET ${setClauses.join(", ")} WHERE ${whereClauses.join(" AND ")} RETURNING *`;
    return this.#recordCompiled(sql, params);
  }

  compileDeleteSql(
    collection: string,
    id: string,
    options?: {
      readonly tenantId?: string;
      readonly expectedVersion?: number;
      readonly softDeleteAtIso?: string;
    },
  ): { readonly sql: string; readonly params: readonly unknown[]; readonly scrubbedSql: string } {
    const safeTable = PostgresAdapter.#quoteTableIdentifier(collection);
    const params: unknown[] = [];
    const whereClauses: string[] = [];

    if (options?.softDeleteAtIso !== undefined) {
      params.push(options.softDeleteAtIso);
      const deletedParam = `$${params.length}`;
      params.push(options.softDeleteAtIso);
      const updatedParam = `$${params.length}`;
      params.push(id);
      whereClauses.push(`"id" = $${params.length}`);
      whereClauses.push(`"deleted_at" IS NULL`);
      if (options.tenantId !== undefined) {
        params.push(options.tenantId);
        whereClauses.push(`"tenant_id" = $${params.length}`);
      }
      if (options.expectedVersion !== undefined) {
        if (!Number.isFinite(options.expectedVersion)) {
          throw new RangeError("expectedVersion must be a finite number.");
        }
        params.push(options.expectedVersion);
        whereClauses.push(`"version" = $${params.length}`);
      }
      const sql = `UPDATE ${safeTable} SET "deleted_at" = ${deletedParam}, "updated_at" = ${updatedParam}, "version" = "version" + 1 WHERE ${whereClauses.join(" AND ")} RETURNING *`;
      return this.#recordCompiled(sql, params);
    }

    params.push(id);
    whereClauses.push(`"id" = $${params.length}`);
    if (options?.tenantId !== undefined) {
      params.push(options.tenantId);
      whereClauses.push(`"tenant_id" = $${params.length}`);
    }
    if (options?.expectedVersion !== undefined) {
      if (!Number.isFinite(options.expectedVersion)) {
        throw new RangeError("expectedVersion must be a finite number.");
      }
      params.push(options.expectedVersion);
      whereClauses.push(`"version" = $${params.length}`);
    }
    const sql = `DELETE FROM ${safeTable} WHERE ${whereClauses.join(" AND ")} RETURNING *`;
    return this.#recordCompiled(sql, params);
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

  #recordCompiled(
    sql: string,
    params: readonly unknown[],
  ): { readonly sql: string; readonly params: readonly unknown[]; readonly scrubbedSql: string } {
    const scrubbedSql = DriverTelemetryScrubber.scrubSql(sql);
    if (this.#compiledQueries.length >= this.#maxCompiledQueries) {
      this.#compiledQueries.shift();
    }
    this.#compiledQueries.push({ sql, scrubbedSql, paramCount: params.length });
    return { sql, params, scrubbedSql };
  }

  static #sanitizeColumnIdentifier(raw: string): string {
    if (
      !PostgresAdapter.#IDENT_PART_REGEX.test(raw) ||
      Buffer.byteLength(raw, "utf8") > PostgresAdapter.#MAX_IDENTIFIER_BYTES
    ) {
      throw new TypeError(`Unsafe SQL identifier "${raw}" rejected.`);
    }
    return raw;
  }

  static #quoteTableIdentifier(raw: string): string {
    const parts = raw.split(".");
    if (parts.length === 0 || parts.length > 2) {
      throw new TypeError(`Unsafe SQL table identifier "${raw}" rejected.`);
    }
    return parts.map((part) => `"${PostgresAdapter.#sanitizeColumnIdentifier(part)}"`).join(".");
  }

  static #isRangeOp(value: unknown): value is QueryRangeOperator<unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return false;
    }
    if ("in" in value) {
      const inVal = Reflect.get(value, "in");
      if (inVal !== undefined && !Array.isArray(inVal)) {
        return false;
      }
      if (Array.isArray(inVal)) {
        return true;
      }
    }
    return (
      "eq" in value ||
      "neq" in value ||
      "gt" in value ||
      "gte" in value ||
      "lt" in value ||
      "lte" in value ||
      "contains" in value
    );
  }

  static #appendRangeClauses(
    col: string,
    op: QueryRangeOperator<unknown>,
    clauses: string[],
    params: unknown[],
  ): void {
    if (op.eq !== undefined) {
      if (op.eq === null) {
        clauses.push(`"${col}" IS NULL`);
      } else {
        params.push(op.eq);
        clauses.push(`"${col}" = $${params.length}`);
      }
    }
    if (op.neq !== undefined) {
      if (op.neq === null) {
        clauses.push(`"${col}" IS NOT NULL`);
      } else {
        params.push(op.neq);
        clauses.push(`"${col}" <> $${params.length}`);
      }
    }
    if (op.gt !== undefined) {
      params.push(op.gt);
      clauses.push(`"${col}" > $${params.length}`);
    }
    if (op.gte !== undefined) {
      params.push(op.gte);
      clauses.push(`"${col}" >= $${params.length}`);
    }
    if (op.lt !== undefined) {
      params.push(op.lt);
      clauses.push(`"${col}" < $${params.length}`);
    }
    if (op.lte !== undefined) {
      params.push(op.lte);
      clauses.push(`"${col}" <= $${params.length}`);
    }
    if (op.in !== undefined) {
      if (!Array.isArray(op.in)) {
        throw new TypeError(`SQL IN operator on "${col}" requires an array.`);
      }
      if (op.in.length === 0) {
        clauses.push("FALSE");
      } else {
        const placeholders: string[] = [];
        for (const item of op.in) {
          params.push(item);
          placeholders.push(`$${params.length}`);
        }
        clauses.push(`"${col}" IN (${placeholders.join(", ")})`);
      }
    }
    if (op.contains !== undefined) {
      const escaped = op.contains
        .replaceAll("\\", "\\\\")
        .replaceAll("%", "\\%")
        .replaceAll("_", "\\_");
      params.push(`%${escaped}%`);
      clauses.push(`"${col}" LIKE $${params.length} ESCAPE '\\'`);
    }
  }
}
