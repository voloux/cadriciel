import { domainConflict, err, ok, transientFault } from "../../result-pipeline/index.js";
import { SchemaDriftGuard } from "../migrations/schema_drift_guard.js";

import type {
  AdapterCapabilities,
  AuditEntryRecord,
  ConsistencyTier,
  DocumentStorePort,
  IsolationLevel,
  NativeEscapeHatchOptions,
  OutboxMessageRecord,
  PaginatedResult,
  QueryOptions,
  QueryRangeOperator,
  RelationalStorePort,
  TransactionHandle,
  TransactionPort,
} from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";

export class InMemoryDatabaseAdapter
  implements RelationalStorePort, DocumentStorePort, TransactionPort
{
  readonly name: string;
  readonly capabilities: AdapterCapabilities = Object.freeze({
    acidTransactions: true,
    savepoints: true,
    advisoryLocks: true,
    fullTextSearch: false,
    vectorSearch: false,
    atomicIncrements: true,
    ttlNative: false,
    outboxCdc: true,
  });

  #collections = new Map<string, Map<string, Record<string, unknown>>>();
  #fencingWatermarks = new Map<string, number>();
  #outbox: OutboxMessageRecord[] = [];
  readonly #schemaChecksums = new Map<string, string>();
  readonly #txSnapshots = new Map<
    string,
    {
      readonly collections: Map<string, Map<string, Record<string, unknown>>>;
      readonly fencingWatermarks: Map<string, number>;
      readonly outbox: OutboxMessageRecord[];
      readonly savepoints: Map<
        string,
        {
          readonly collections: Map<string, Map<string, Record<string, unknown>>>;
          readonly fencingWatermarks: Map<string, number>;
          readonly outbox: OutboxMessageRecord[];
        }
      >;
      readonly commitHooks: Array<() => Promise<void> | void>;
      readonly rollbackHooks: Array<() => Promise<void> | void>;
    }
  >();
  #txCounter = 0;
  #replicaLagMs = 0;
  #lastConsistencyUsed: ConsistencyTier = "primary";

  constructor(name = "in-memory-database") {
    this.name = name;
  }

  setSchemaChecksum(version: string, checksum: string): void {
    this.#schemaChecksums.set(version, checksum);
  }

  setSimulatedReplicaLagMs(lagMs: number): void {
    this.#replicaLagMs = Math.max(0, lagMs);
  }

  getLastConsistencyUsed(): ConsistencyTier {
    return this.#lastConsistencyUsed;
  }

  getReplicaLagMs(): number {
    return this.#replicaLagMs;
  }

  async ping(signal?: AbortSignal): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    if (signal?.aborted === true) {
      return err(transientFault("QUERY_ABORTED", "Database ping aborted."));
    }
    return ok(undefined);
  }

  async verifySchemaChecksums(
    expected: Readonly<Record<string, string>>,
  ): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    const actual: Record<string, string> = {};
    for (const [key, value] of this.#schemaChecksums) {
      actual[key] = value;
    }
    return SchemaDriftGuard.verify(expected, actual);
  }

  async begin(isolation: IsolationLevel): Promise<Result<TransactionHandle, PlatformFault>> {
    await Promise.resolve();
    this.#txCounter += 1;
    const id = `tx_${this.#txCounter}`;
    const commitHooks: Array<() => Promise<void> | void> = [];
    const rollbackHooks: Array<() => Promise<void> | void> = [];
    const stagedOutbox: OutboxMessageRecord[] = [];
    const stagedAudit: AuditEntryRecord[] = [];

    this.#txSnapshots.set(id, {
      collections: InMemoryDatabaseAdapter.#cloneCollections(this.#collections),
      fencingWatermarks: new Map(this.#fencingWatermarks),
      outbox: structuredClone(this.#outbox),
      savepoints: new Map(),
      commitHooks,
      rollbackHooks,
    });

    const handle: TransactionHandle = {
      id,
      isolation,
      depth: this.#txSnapshots.size,
      onCommit: (hook) => {
        commitHooks.push(hook);
      },
      onRollback: (hook) => {
        rollbackHooks.push(hook);
      },
      stageOutboxMessage: (record) => {
        stagedOutbox.push(record);
      },
      stageAuditRecord: (record) => {
        stagedAudit.push(record);
      },
      getStagedOutboxMessages: () => [...stagedOutbox],
      getStagedAuditRecords: () => [...stagedAudit],
    };
    return ok(handle);
  }

  async commit(handle: TransactionHandle): Promise<Result<void, PlatformFault>> {
    const entry = this.#txSnapshots.get(handle.id);
    if (entry === undefined) {
      return err(
        domainConflict("TRANSACTION_NOT_ACTIVE", `Transaction "${handle.id}" is not active.`),
      );
    }
    this.#txSnapshots.delete(handle.id);
    await entry.commitHooks.reduce<Promise<void>>(async (chain, hook) => {
      await chain;
      await hook();
    }, Promise.resolve());
    return ok(undefined);
  }

  async rollback(handle: TransactionHandle): Promise<Result<void, PlatformFault>> {
    const entry = this.#txSnapshots.get(handle.id);
    if (entry === undefined) {
      return ok(undefined);
    }
    this.#collections = entry.collections;
    this.#fencingWatermarks = entry.fencingWatermarks;
    this.#outbox = entry.outbox;
    this.#txSnapshots.delete(handle.id);
    await entry.rollbackHooks.reduce<Promise<void>>(async (chain, hook) => {
      await chain;
      await hook();
    }, Promise.resolve());
    return ok(undefined);
  }

  async savepoint(handle: TransactionHandle, name: string): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    const entry = this.#txSnapshots.get(handle.id);
    if (entry === undefined) {
      return err(
        domainConflict("TRANSACTION_NOT_ACTIVE", `Transaction "${handle.id}" is not active.`),
      );
    }
    entry.savepoints.set(name, {
      collections: InMemoryDatabaseAdapter.#cloneCollections(this.#collections),
      fencingWatermarks: new Map(this.#fencingWatermarks),
      outbox: structuredClone(this.#outbox),
    });
    return ok(undefined);
  }

  async releaseSavepoint(
    handle: TransactionHandle,
    name: string,
  ): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    const entry = this.#txSnapshots.get(handle.id);
    entry?.savepoints.delete(name);
    return ok(undefined);
  }

  async rollbackToSavepoint(
    handle: TransactionHandle,
    name: string,
  ): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    const entry = this.#txSnapshots.get(handle.id);
    const snap = entry?.savepoints.get(name);
    if (snap === undefined) {
      return err(domainConflict("SAVEPOINT_NOT_FOUND", `Savepoint "${name}" not found.`));
    }
    this.#collections = snap.collections;
    this.#fencingWatermarks = snap.fencingWatermarks;
    this.#outbox = snap.outbox;
    entry?.savepoints.delete(name);
    return ok(undefined);
  }

  async findById(
    collection: string,
    id: string,
    options?: {
      readonly tenantId?: string;
      readonly consistency?: ConsistencyTier;
      readonly includeDeleted?: boolean;
      readonly signal?: AbortSignal;
    },
  ): Promise<Result<Readonly<Record<string, unknown>> | null, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("QUERY_ABORTED", "Database query aborted by AbortSignal."));
    }
    this.#lastConsistencyUsed = options?.consistency ?? "primary";
    const row = this.#collections.get(collection)?.get(id);
    if (row === undefined) {
      return ok(null);
    }
    if (options?.tenantId !== undefined && row["tenantId"] !== options.tenantId) {
      return ok(null);
    }
    if (
      options?.includeDeleted !== true &&
      row["deletedAt"] !== null &&
      row["deletedAt"] !== undefined
    ) {
      return ok(null);
    }
    return ok(structuredClone(row));
  }

  async findMany(
    collection: string,
    options?: QueryOptions<Readonly<Record<string, unknown>>> & { readonly tenantId?: string },
  ): Promise<Result<PaginatedResult<Readonly<Record<string, unknown>>>, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("QUERY_ABORTED", "Database query aborted by AbortSignal."));
    }
    this.#lastConsistencyUsed = options?.consistency ?? "primary";
    const rows = this.#filterRows(collection, options);
    const parsedCursor = options?.cursor === undefined ? 0 : Number.parseInt(options.cursor, 10);
    const offset = Number.isFinite(parsedCursor) ? Math.max(0, parsedCursor) : 0;
    const limit = options?.limit ?? 100;
    const page = rows.slice(offset, offset + limit).map((row) => structuredClone(row));
    const hasMore = offset + limit < rows.length;
    return ok({ items: page, nextCursor: hasMore ? String(offset + limit) : null, hasMore });
  }

  async sum(
    collection: string,
    field: string,
    options?: QueryOptions<Readonly<Record<string, unknown>>> & { readonly tenantId?: string },
  ): Promise<Result<number, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("QUERY_ABORTED", "Database sum query aborted."));
    }
    this.#lastConsistencyUsed = options?.consistency ?? "primary";
    const rows = this.#filterRows(collection, options);
    let total = 0;
    for (const row of rows) {
      const value = row[field];
      if (typeof value === "number") {
        total += value;
      }
    }
    return ok(total);
  }

  async count(
    collection: string,
    options?: QueryOptions<Readonly<Record<string, unknown>>> & { readonly tenantId?: string },
  ): Promise<Result<number, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("QUERY_ABORTED", "Database count query aborted."));
    }
    this.#lastConsistencyUsed = options?.consistency ?? "primary";
    return ok(this.#filterRows(collection, options).length);
  }

  async insert(
    collection: string,
    record: Readonly<Record<string, unknown>>,
    options?: {
      readonly fencingKey?: string;
      readonly fencingToken?: number;
      readonly signal?: AbortSignal;
    },
  ): Promise<Result<Readonly<Record<string, unknown>>, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("QUERY_ABORTED", "Database insert aborted."));
    }
    const fenceRes = this.#checkFencingToken(options?.fencingKey, options?.fencingToken);
    if (!fenceRes.ok) {
      return err(fenceRes.error);
    }
    const id = typeof record["id"] === "string" ? record["id"] : "";
    if (id.length === 0) {
      return err(domainConflict("MISSING_RECORD_ID", "Inserted record must include string id."));
    }
    let table = this.#collections.get(collection);
    if (table === undefined) {
      table = new Map();
      this.#collections.set(collection, table);
    }
    if (table.has(id)) {
      return err(domainConflict("UNIQUE_CONSTRAINT_VIOLATION", `Record "${id}" already exists.`));
    }
    const stored = structuredClone({ ...record });
    table.set(id, stored);
    return ok(structuredClone(stored));
  }

  async update(
    collection: string,
    id: string,
    patch: Readonly<Record<string, unknown>>,
    options?: {
      readonly tenantId?: string;
      readonly expectedVersion?: number;
      readonly fencingKey?: string;
      readonly fencingToken?: number;
      readonly signal?: AbortSignal;
    },
  ): Promise<Result<Readonly<Record<string, unknown>>, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("QUERY_ABORTED", "Database update aborted."));
    }
    const fenceRes = this.#checkFencingToken(options?.fencingKey, options?.fencingToken);
    if (!fenceRes.ok) {
      return err(fenceRes.error);
    }
    const table = this.#collections.get(collection);
    const existing = table?.get(id);
    if (existing === undefined) {
      return err(
        domainConflict("RECORD_NOT_FOUND", `Record "${id}" not found in "${collection}".`),
      );
    }
    if (options?.tenantId !== undefined && existing["tenantId"] !== options.tenantId) {
      return err(domainConflict("RECORD_NOT_FOUND", `Record "${id}" not found for tenant.`));
    }
    const currentVersion = typeof existing["version"] === "number" ? existing["version"] : 1;
    if (options?.expectedVersion !== undefined && currentVersion !== options.expectedVersion) {
      return err(
        domainConflict(
          "CONCURRENCY_CONFLICT",
          `Optimistic concurrency mismatch on "${id}": expected version ${options.expectedVersion}, found ${currentVersion}.`,
        ),
      );
    }
    const updated: Record<string, unknown> = {
      ...existing,
      ...structuredClone({ ...patch }),
      id,
      version: currentVersion + 1,
    };
    table?.set(id, updated);
    return ok(structuredClone(updated));
  }

  async softDelete(
    collection: string,
    id: string,
    deletedAtIso: string,
    options?: { readonly tenantId?: string; readonly signal?: AbortSignal },
  ): Promise<Result<boolean, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("QUERY_ABORTED", "Database softDelete aborted."));
    }
    const existing = this.#collections.get(collection)?.get(id);
    if (existing === undefined) {
      return ok(false);
    }
    if (options?.tenantId !== undefined && existing["tenantId"] !== options.tenantId) {
      return ok(false);
    }
    existing["deletedAt"] = deletedAtIso;
    return ok(true);
  }

  async hardDelete(
    collection: string,
    id: string,
    options?: { readonly tenantId?: string; readonly signal?: AbortSignal },
  ): Promise<Result<boolean, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("QUERY_ABORTED", "Database hardDelete aborted."));
    }
    const table = this.#collections.get(collection);
    const existing = table?.get(id);
    if (existing === undefined) {
      return ok(false);
    }
    if (options?.tenantId !== undefined && existing["tenantId"] !== options.tenantId) {
      return ok(false);
    }
    return ok(table?.delete(id) ?? false);
  }

  async appendOutboxMessages(
    messages: readonly OutboxMessageRecord[],
  ): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    for (const msg of messages) {
      this.#outbox.push(structuredClone(msg));
    }
    return ok(undefined);
  }

  async fetchPendingOutboxMessages(
    batchSize: number,
    nowMs: number,
  ): Promise<Result<readonly OutboxMessageRecord[], PlatformFault>> {
    await Promise.resolve();
    const eligible = this.#outbox
      .filter(
        (msg) =>
          msg.status === "pending" &&
          (msg.deliverAfterMs === undefined || msg.deliverAfterMs <= nowMs),
      )
      .toSorted((left, right) => (right.priority ?? 0) - (left.priority ?? 0))
      .slice(0, batchSize);
    return ok(eligible.map((item) => structuredClone(item)));
  }

  async updateOutboxMessage(
    id: string,
    patch: Partial<OutboxMessageRecord>,
  ): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    const idx = this.#outbox.findIndex((item) => item.id === id);
    if (idx !== -1) {
      const current = this.#outbox[idx];
      if (current !== undefined) {
        this.#outbox[idx] = { ...current, ...patch };
      }
    }
    return ok(undefined);
  }

  async withNative<TResult>(
    options: NativeEscapeHatchOptions,
    fn: (nativeClient: unknown) => Promise<TResult>,
  ): Promise<Result<TResult, PlatformFault>> {
    if (options.signal?.aborted === true) {
      return err(transientFault("QUERY_ABORTED", "Native escape hatch aborted."));
    }
    const result = await fn(this.#collections);
    return ok(result);
  }

  async putDocument(
    collection: string,
    id: string,
    document: Readonly<Record<string, unknown>>,
  ): Promise<Result<Readonly<Record<string, unknown>>, PlatformFault>> {
    let table = this.#collections.get(collection);
    if (table === undefined) {
      table = new Map();
      this.#collections.set(collection, table);
    }
    const stored = structuredClone({ ...document, id });
    table.set(id, stored);
    await Promise.resolve();
    return ok(structuredClone(stored));
  }

  async getDocument(
    collection: string,
    id: string,
    tenantId?: string,
  ): Promise<Result<Readonly<Record<string, unknown>> | null, PlatformFault>> {
    return this.findById(collection, id, tenantId === undefined ? {} : { tenantId });
  }

  async queryDocuments(
    collection: string,
    options?: QueryOptions<Readonly<Record<string, unknown>>> & { readonly tenantId?: string },
  ): Promise<Result<ReadonlyArray<Readonly<Record<string, unknown>>>, PlatformFault>> {
    const res = await this.findMany(collection, options);
    if (!res.ok) {
      return err(res.error);
    }
    return ok(res.value.items);
  }

  async deleteDocument(
    collection: string,
    id: string,
    tenantId?: string,
  ): Promise<Result<boolean, PlatformFault>> {
    return this.hardDelete(collection, id, tenantId === undefined ? {} : { tenantId });
  }

  getRawRecord(collection: string, id: string): Readonly<Record<string, unknown>> | undefined {
    const row = this.#collections.get(collection)?.get(id);
    return row === undefined ? undefined : structuredClone(row);
  }

  async dispose(): Promise<void> {
    await Promise.resolve();
    this.#txSnapshots.clear();
  }

  #checkFencingToken(
    fencingKey: string | undefined,
    fencingToken: number | undefined,
  ): Result<void, PlatformFault> {
    if (fencingKey === undefined || fencingToken === undefined) {
      return ok(undefined);
    }
    const lastSeen = this.#fencingWatermarks.get(fencingKey) ?? 0;
    if (fencingToken <= lastSeen) {
      return err(
        domainConflict(
          "STALE_FENCING_TOKEN",
          `Rejected stale write on "${fencingKey}": token ${fencingToken} <= watermark ${lastSeen}.`,
        ),
      );
    }
    this.#fencingWatermarks.set(fencingKey, fencingToken);
    return ok(undefined);
  }

  #filterRows(
    collection: string,
    options?: QueryOptions<Readonly<Record<string, unknown>>> & { readonly tenantId?: string },
  ): Array<Record<string, unknown>> {
    const table = this.#collections.get(collection);
    if (table === undefined) {
      return [];
    }
    const matched: Array<Record<string, unknown>> = [];
    for (const row of table.values()) {
      if (options?.tenantId !== undefined && row["tenantId"] !== options.tenantId) {
        continue;
      }
      if (
        options?.includeDeleted !== true &&
        row["deletedAt"] !== null &&
        row["deletedAt"] !== undefined
      ) {
        continue;
      }
      if (
        options?.where !== undefined &&
        !InMemoryDatabaseAdapter.#matchesWhere(row, options.where)
      ) {
        continue;
      }
      matched.push(row);
    }
    if (options?.orderBy !== undefined) {
      const { field, direction } = options.orderBy;
      const mult = direction === "asc" ? 1 : -1;
      matched.sort((left, right) => {
        const lVal = left[field];
        const rVal = right[field];
        if (typeof lVal === "number" && typeof rVal === "number") {
          return (lVal - rVal) * mult;
        }
        const lStr = typeof lVal === "string" ? lVal : JSON.stringify(lVal ?? "");
        const rStr = typeof rVal === "string" ? rVal : JSON.stringify(rVal ?? "");
        return lStr.localeCompare(rStr) * mult;
      });
    }
    return matched;
  }

  static #matchesWhere(
    row: Readonly<Record<string, unknown>>,
    where: Readonly<Record<string, unknown>>,
  ): boolean {
    for (const [key, predicate] of Object.entries(where)) {
      if (predicate === undefined) {
        continue;
      }
      const value = row[key];
      if (InMemoryDatabaseAdapter.#isRangeOp(predicate)) {
        if (predicate.eq !== undefined && value !== predicate.eq) {
          return false;
        }
        if (predicate.neq !== undefined && value === predicate.neq) {
          return false;
        }
        if (
          predicate.gt !== undefined &&
          !(typeof value === "number" && typeof predicate.gt === "number" && value > predicate.gt)
        ) {
          return false;
        }
        if (
          predicate.gte !== undefined &&
          !(
            typeof value === "number" &&
            typeof predicate.gte === "number" &&
            value >= predicate.gte
          )
        ) {
          return false;
        }
        if (
          predicate.lt !== undefined &&
          !(typeof value === "number" && typeof predicate.lt === "number" && value < predicate.lt)
        ) {
          return false;
        }
        if (
          predicate.lte !== undefined &&
          !(
            typeof value === "number" &&
            typeof predicate.lte === "number" &&
            value <= predicate.lte
          )
        ) {
          return false;
        }
        if (predicate.in !== undefined && !predicate.in.includes(value)) {
          return false;
        }
        if (
          predicate.contains !== undefined &&
          !(typeof value === "string" && value.includes(predicate.contains))
        ) {
          return false;
        }
      } else if (value !== predicate) {
        return false;
      }
    }
    return true;
  }

  static #isRangeOp(value: unknown): value is QueryRangeOperator<unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return false;
    }
    return (
      "eq" in value ||
      "neq" in value ||
      "gt" in value ||
      "gte" in value ||
      "lt" in value ||
      "lte" in value ||
      "in" in value ||
      "contains" in value
    );
  }

  static #cloneCollections(
    source: Map<string, Map<string, Record<string, unknown>>>,
  ): Map<string, Map<string, Record<string, unknown>>> {
    const cloned = new Map<string, Map<string, Record<string, unknown>>>();
    for (const [colName, table] of source) {
      const tableClone = new Map<string, Record<string, unknown>>();
      for (const [rowId, row] of table) {
        tableClone.set(rowId, structuredClone(row));
      }
      cloned.set(colName, tableClone);
    }
    return cloned;
  }
}
