import {
  domainConflict,
  err,
  internalFault,
  ok,
  transientFault,
  validationFault,
} from "../../result-pipeline/index.js";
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
  static readonly #ISO_DATE_PATTERN =
    /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/;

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

  readonly #collections = new Map<string, Map<string, Record<string, unknown>>>();
  readonly #fencingWatermarks = new Map<string, number>();
  readonly #outbox: OutboxMessageRecord[] = [];
  readonly #schemaChecksums = new Map<string, string>();
  readonly #txStates = new Map<
    string,
    {
      readonly id: string;
      readonly isolation: IsolationLevel;
      readonly baseCollections: Map<string, Map<string, Record<string, unknown>>> | null;
      rowDeltas: Map<string, Map<string, Record<string, unknown> | null>>;
      fencingDeltas: Map<string, number>;
      outboxAppends: OutboxMessageRecord[];
      outboxPatches: Map<string, Partial<OutboxMessageRecord>>;
      readonly stagedOutbox: OutboxMessageRecord[];
      readonly stagedAudit: AuditEntryRecord[];
      readonly commitHooks: Array<() => Promise<void> | void>;
      readonly rollbackHooks: Array<() => Promise<void> | void>;
      readonly savepoints: Map<
        string,
        {
          readonly rowDeltas: Map<string, Map<string, Record<string, unknown> | null>>;
          readonly fencingDeltas: Map<string, number>;
          readonly outboxAppends: OutboxMessageRecord[];
          readonly outboxPatches: Map<string, Partial<OutboxMessageRecord>>;
          readonly stagedOutbox: OutboxMessageRecord[];
          readonly stagedAudit: AuditEntryRecord[];
          readonly commitHooks: Array<() => Promise<void> | void>;
          readonly rollbackHooks: Array<() => Promise<void> | void>;
        }
      >;
    }
  >();
  readonly #txStack: string[] = [];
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
    this.#replicaLagMs = Number.isFinite(lagMs) ? Math.max(0, lagMs) : 0;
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

  async begin(
    isolation: IsolationLevel,
    options?: { readonly signal?: AbortSignal | undefined },
  ): Promise<Result<TransactionHandle, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("QUERY_ABORTED", "Database transaction begin aborted."));
    }
    this.#txCounter += 1;
    const id = `tx_${this.#txCounter}`;
    const commitHooks: Array<() => Promise<void> | void> = [];
    const rollbackHooks: Array<() => Promise<void> | void> = [];
    const stagedOutbox: OutboxMessageRecord[] = [];
    const stagedAudit: AuditEntryRecord[] = [];
    const needsSnapshot = isolation === "repeatableRead" || isolation === "serializable";

    this.#txStates.set(id, {
      id,
      isolation,
      baseCollections: needsSnapshot
        ? InMemoryDatabaseAdapter.#cloneCollections(this.#collections)
        : null,
      rowDeltas: new Map(),
      fencingDeltas: new Map(),
      outboxAppends: [],
      outboxPatches: new Map(),
      stagedOutbox,
      stagedAudit,
      commitHooks,
      rollbackHooks,
      savepoints: new Map(),
    });
    this.#txStack.push(id);

    const handle: TransactionHandle = {
      id,
      isolation,
      depth: this.#txStates.size,
      onCommit: (hook) => {
        commitHooks.push(hook);
      },
      onRollback: (hook) => {
        rollbackHooks.push(hook);
      },
      stageOutboxMessage: (record) => {
        stagedOutbox.push(structuredClone(record));
      },
      stageAuditRecord: (record) => {
        stagedAudit.push(structuredClone(record));
      },
      getStagedOutboxMessages: () => stagedOutbox.map((item) => structuredClone(item)),
      getStagedAuditRecords: () => stagedAudit.map((item) => structuredClone(item)),
    };
    return ok(handle);
  }

  async commit(handle: TransactionHandle): Promise<Result<void, PlatformFault>> {
    const entry = this.#txStates.get(handle.id);
    if (entry === undefined) {
      return err(
        domainConflict("TRANSACTION_NOT_ACTIVE", `Transaction "${handle.id}" is not active.`),
      );
    }

    // Apply per-transaction deltas atomically onto committed state
    for (const [colName, deltaTable] of entry.rowDeltas) {
      let table = this.#collections.get(colName);
      if (table === undefined) {
        table = new Map();
        this.#collections.set(colName, table);
      }
      for (const [rowId, rowVal] of deltaTable) {
        if (rowVal === null) {
          table.delete(rowId);
        } else {
          table.set(rowId, structuredClone(rowVal));
        }
      }
    }

    for (const [key, token] of entry.fencingDeltas) {
      const current = this.#fencingWatermarks.get(key) ?? 0;
      if (token > current) {
        this.#fencingWatermarks.set(key, token);
      }
    }

    for (const msg of entry.outboxAppends) {
      this.#outbox.push(structuredClone(msg));
    }

    for (const [msgId, patch] of entry.outboxPatches) {
      const idx = this.#outbox.findIndex((item) => item.id === msgId);
      if (idx !== -1) {
        const current = this.#outbox[idx];
        if (current !== undefined) {
          this.#outbox[idx] = { ...current, ...structuredClone(patch) };
        }
      }
    }

    this.#removeActiveTx(handle.id);

    // Isolate post-commit hook failures so commit remains committed and all hooks run
    await entry.commitHooks.reduce<Promise<void>>(async (chain, hook) => {
      await chain;
      try {
        await hook();
      } catch {
        // Post-commit hooks must not fail or mask an already-committed transaction.
      }
    }, Promise.resolve());
    return ok(undefined);
  }

  async rollback(handle: TransactionHandle): Promise<Result<void, PlatformFault>> {
    const entry = this.#txStates.get(handle.id);
    if (entry === undefined) {
      return ok(undefined);
    }
    this.#removeActiveTx(handle.id);
    await entry.rollbackHooks.reduce<Promise<void>>(async (chain, hook) => {
      await chain;
      try {
        await hook();
      } catch {
        // Isolate rollback hook failures so remaining hooks execute.
      }
    }, Promise.resolve());
    return ok(undefined);
  }

  async savepoint(handle: TransactionHandle, name: string): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    const entry = this.#txStates.get(handle.id);
    if (entry === undefined) {
      return err(
        domainConflict("TRANSACTION_NOT_ACTIVE", `Transaction "${handle.id}" is not active.`),
      );
    }
    entry.savepoints.set(name, {
      rowDeltas: InMemoryDatabaseAdapter.#cloneRowDeltas(entry.rowDeltas),
      fencingDeltas: new Map(entry.fencingDeltas),
      outboxAppends: structuredClone(entry.outboxAppends),
      outboxPatches: InMemoryDatabaseAdapter.#cloneOutboxPatches(entry.outboxPatches),
      stagedOutbox: structuredClone(entry.stagedOutbox),
      stagedAudit: structuredClone(entry.stagedAudit),
      commitHooks: [...entry.commitHooks],
      rollbackHooks: [...entry.rollbackHooks],
    });
    return ok(undefined);
  }

  async releaseSavepoint(
    handle: TransactionHandle,
    name: string,
  ): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    const entry = this.#txStates.get(handle.id);
    if (entry === undefined) {
      return ok(undefined);
    }
    InMemoryDatabaseAdapter.#deleteSavepointAndLater(entry.savepoints, name);
    return ok(undefined);
  }

  async rollbackToSavepoint(
    handle: TransactionHandle,
    name: string,
  ): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    const entry = this.#txStates.get(handle.id);
    const snap = entry?.savepoints.get(name);
    if (entry === undefined || snap === undefined) {
      return err(domainConflict("SAVEPOINT_NOT_FOUND", `Savepoint "${name}" not found.`));
    }
    entry.rowDeltas = InMemoryDatabaseAdapter.#cloneRowDeltas(snap.rowDeltas);
    entry.fencingDeltas = new Map(snap.fencingDeltas);
    entry.outboxAppends = structuredClone(snap.outboxAppends);
    entry.outboxPatches = InMemoryDatabaseAdapter.#cloneOutboxPatches(snap.outboxPatches);
    entry.stagedOutbox.splice(0, entry.stagedOutbox.length, ...structuredClone(snap.stagedOutbox));
    entry.stagedAudit.splice(0, entry.stagedAudit.length, ...structuredClone(snap.stagedAudit));
    entry.commitHooks.splice(0, entry.commitHooks.length, ...snap.commitHooks);
    entry.rollbackHooks.splice(0, entry.rollbackHooks.length, ...snap.rollbackHooks);
    InMemoryDatabaseAdapter.#deleteSavepointAndLater(entry.savepoints, name);
    return ok(undefined);
  }

  async findById(
    collection: string,
    id: string,
    options?: {
      readonly tenantId?: string;
      readonly consistency?: ConsistencyTier;
      readonly includeDeleted?: boolean;
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal;
    },
  ): Promise<Result<Readonly<Record<string, unknown>> | null, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("QUERY_ABORTED", "Database query aborted by AbortSignal."));
    }
    const txRes = this.#resolveTx(options?.tx);
    if (!txRes.ok) {
      return err(txRes.error);
    }
    this.#lastConsistencyUsed = options?.consistency ?? "primary";
    const row = this.#readRow(txRes.value, collection, id);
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
    const txRes = this.#resolveTx(options?.tx);
    if (!txRes.ok) {
      return err(txRes.error);
    }
    if (options?.cursor !== undefined && !/^\d+$/.test(options.cursor)) {
      return err(
        validationFault(
          [
            {
              path: "cursor",
              code: "INVALID_CURSOR",
              message: "Pagination cursor must be a non-negative integer string.",
            },
          ],
          "Malformed pagination cursor.",
        ),
      );
    }
    this.#lastConsistencyUsed = options?.consistency ?? "primary";
    const rows = this.#filterRows(txRes.value, collection, options);
    const offset = options?.cursor === undefined ? 0 : Number.parseInt(options.cursor, 10);
    const rawLimit = options?.limit ?? 100;
    const limit = Number.isFinite(rawLimit) ? Math.max(0, Math.floor(rawLimit)) : 0;
    if (limit === 0) {
      return ok({ items: [], nextCursor: null, hasMore: false });
    }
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
    const txRes = this.#resolveTx(options?.tx);
    if (!txRes.ok) {
      return err(txRes.error);
    }
    this.#lastConsistencyUsed = options?.consistency ?? "primary";
    const rows = this.#filterRows(txRes.value, collection, options);
    let total = 0;
    for (const row of rows) {
      const value = row[field];
      if (typeof value === "number" && !Number.isNaN(value)) {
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
    const txRes = this.#resolveTx(options?.tx);
    if (!txRes.ok) {
      return err(txRes.error);
    }
    this.#lastConsistencyUsed = options?.consistency ?? "primary";
    return ok(this.#filterRows(txRes.value, collection, options).length);
  }

  async insert(
    collection: string,
    record: Readonly<Record<string, unknown>>,
    options?: {
      readonly fencingKey?: string;
      readonly fencingToken?: number;
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal;
    },
  ): Promise<Result<Readonly<Record<string, unknown>>, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("QUERY_ABORTED", "Database insert aborted."));
    }
    const txRes = this.#resolveTx(options?.tx);
    if (!txRes.ok) {
      return err(txRes.error);
    }
    const tx = txRes.value;

    const fenceRes = this.#validateFencingToken(tx, options?.fencingKey, options?.fencingToken);
    if (!fenceRes.ok) {
      return err(fenceRes.error);
    }
    const id = typeof record["id"] === "string" ? record["id"] : "";
    if (id.length === 0) {
      return err(domainConflict("MISSING_RECORD_ID", "Inserted record must include string id."));
    }
    if (this.#readRow(tx, collection, id) !== undefined) {
      return err(domainConflict("UNIQUE_CONSTRAINT_VIOLATION", `Record "${id}" already exists.`));
    }

    const stored = structuredClone({ ...record });
    this.#writeRow(tx, collection, id, stored);
    this.#advanceFencingToken(tx, options?.fencingKey, options?.fencingToken);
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
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal;
    },
  ): Promise<Result<Readonly<Record<string, unknown>>, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("QUERY_ABORTED", "Database update aborted."));
    }
    const txRes = this.#resolveTx(options?.tx);
    if (!txRes.ok) {
      return err(txRes.error);
    }
    const tx = txRes.value;

    const fenceRes = this.#validateFencingToken(tx, options?.fencingKey, options?.fencingToken);
    if (!fenceRes.ok) {
      return err(fenceRes.error);
    }
    const existing = this.#readRow(tx, collection, id);
    if (existing === undefined) {
      return err(
        domainConflict("RECORD_NOT_FOUND", `Record "${id}" not found in "${collection}".`),
      );
    }
    if (options?.tenantId !== undefined && existing["tenantId"] !== options.tenantId) {
      return err(domainConflict("RECORD_NOT_FOUND", `Record "${id}" not found for tenant.`));
    }
    if (existing["deletedAt"] !== null && existing["deletedAt"] !== undefined) {
      return err(domainConflict("RECORD_NOT_FOUND", `Record "${id}" has been soft-deleted.`));
    }
    if (Object.hasOwn(patch, "tenantId") && patch["tenantId"] !== existing["tenantId"]) {
      return err(domainConflict("IMMUTABLE_FIELD", 'Cannot mutate "tenantId" via update().'));
    }
    if (Object.hasOwn(patch, "deletedAt") && patch["deletedAt"] !== existing["deletedAt"]) {
      return err(
        domainConflict(
          "IMMUTABLE_FIELD",
          'Cannot mutate "deletedAt" via update(); use softDelete() instead.',
        ),
      );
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

    const clonedPatch = structuredClone({ ...patch });
    delete clonedPatch["id"];
    delete clonedPatch["tenantId"];
    delete clonedPatch["deletedAt"];

    const updated: Record<string, unknown> = {
      ...structuredClone(existing),
      ...clonedPatch,
      id,
      version: currentVersion + 1,
    };
    this.#writeRow(tx, collection, id, updated);
    this.#advanceFencingToken(tx, options?.fencingKey, options?.fencingToken);
    return ok(structuredClone(updated));
  }

  async softDelete(
    collection: string,
    id: string,
    deletedAtIso: string,
    options?: {
      readonly tenantId?: string;
      readonly expectedVersion?: number | undefined;
      readonly fencingKey?: string | undefined;
      readonly fencingToken?: number | undefined;
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal;
    },
  ): Promise<Result<boolean, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("QUERY_ABORTED", "Database softDelete aborted."));
    }
    const txRes = this.#resolveTx(options?.tx);
    if (!txRes.ok) {
      return err(txRes.error);
    }
    const tx = txRes.value;

    const fenceRes = this.#validateFencingToken(tx, options?.fencingKey, options?.fencingToken);
    if (!fenceRes.ok) {
      return err(fenceRes.error);
    }
    const existing = this.#readRow(tx, collection, id);
    if (existing === undefined) {
      return ok(false);
    }
    if (options?.tenantId !== undefined && existing["tenantId"] !== options.tenantId) {
      return ok(false);
    }
    if (existing["deletedAt"] !== null && existing["deletedAt"] !== undefined) {
      return ok(false);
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
      ...structuredClone(existing),
      deletedAt: deletedAtIso,
      updatedAt: deletedAtIso,
      version: currentVersion + 1,
    };
    this.#writeRow(tx, collection, id, updated);
    this.#advanceFencingToken(tx, options?.fencingKey, options?.fencingToken);
    return ok(true);
  }

  async hardDelete(
    collection: string,
    id: string,
    options?: {
      readonly tenantId?: string;
      readonly expectedVersion?: number | undefined;
      readonly fencingKey?: string | undefined;
      readonly fencingToken?: number | undefined;
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal;
    },
  ): Promise<Result<boolean, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("QUERY_ABORTED", "Database hardDelete aborted."));
    }
    const txRes = this.#resolveTx(options?.tx);
    if (!txRes.ok) {
      return err(txRes.error);
    }
    const tx = txRes.value;

    const fenceRes = this.#validateFencingToken(tx, options?.fencingKey, options?.fencingToken);
    if (!fenceRes.ok) {
      return err(fenceRes.error);
    }
    const existing = this.#readRow(tx, collection, id);
    if (existing === undefined) {
      return ok(false);
    }
    if (options?.tenantId !== undefined && existing["tenantId"] !== options.tenantId) {
      return ok(false);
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
    this.#deleteRow(tx, collection, id);
    this.#advanceFencingToken(tx, options?.fencingKey, options?.fencingToken);
    return ok(true);
  }

  async appendOutboxMessages(
    messages: readonly OutboxMessageRecord[],
    options?: {
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal | undefined;
    },
  ): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("QUERY_ABORTED", "Outbox append aborted."));
    }
    const txRes = this.#resolveTx(options?.tx);
    if (!txRes.ok) {
      return err(txRes.error);
    }
    const target = txRes.value === null ? this.#outbox : txRes.value.outboxAppends;
    for (const msg of messages) {
      target.push(structuredClone(msg));
    }
    return ok(undefined);
  }

  async fetchPendingOutboxMessages(
    batchSize: number,
    nowMs: number,
    options?: {
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal | undefined;
    },
  ): Promise<Result<readonly OutboxMessageRecord[], PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("QUERY_ABORTED", "Outbox fetch aborted."));
    }
    const txRes = this.#resolveTx(options?.tx);
    if (!txRes.ok) {
      return err(txRes.error);
    }
    const tx = txRes.value;
    const combined: OutboxMessageRecord[] = this.#outbox.map((msg) => {
      const patch = tx?.outboxPatches.get(msg.id);
      return patch === undefined ? msg : { ...msg, ...patch };
    });
    if (tx !== null) {
      for (const msg of tx.outboxAppends) {
        const patch = tx.outboxPatches.get(msg.id);
        combined.push(patch === undefined ? msg : { ...msg, ...patch });
      }
    }
    const limit = Number.isFinite(batchSize) ? Math.max(0, Math.floor(batchSize)) : 0;
    const eligible = combined
      .filter(
        (msg) =>
          msg.status === "pending" &&
          (msg.deliverAfterMs === undefined || msg.deliverAfterMs <= nowMs),
      )
      .toSorted((left, right) => (right.priority ?? 0) - (left.priority ?? 0))
      .slice(0, limit);
    return ok(eligible.map((item) => structuredClone(item)));
  }

  async updateOutboxMessage(
    id: string,
    patch: Partial<OutboxMessageRecord>,
    options?: {
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal | undefined;
    },
  ): Promise<Result<void, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("QUERY_ABORTED", "Outbox update aborted."));
    }
    const txRes = this.#resolveTx(options?.tx);
    if (!txRes.ok) {
      return err(txRes.error);
    }
    const clonedPatch = structuredClone(patch);
    const tx = txRes.value;
    if (tx !== null) {
      const existingPatch = tx.outboxPatches.get(id);
      tx.outboxPatches.set(
        id,
        existingPatch === undefined ? clonedPatch : { ...existingPatch, ...clonedPatch },
      );
      return ok(undefined);
    }
    const idx = this.#outbox.findIndex((item) => item.id === id);
    if (idx !== -1) {
      const current = this.#outbox[idx];
      if (current !== undefined) {
        this.#outbox[idx] = { ...current, ...clonedPatch };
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
    try {
      const result = await fn(this.#collections);
      return ok(result);
    } catch (error) {
      return err(
        internalFault(
          undefined,
          error instanceof Error ? error.message : "Native database operation failed.",
        ),
      );
    }
  }

  async putDocument(
    collection: string,
    id: string,
    document: Readonly<Record<string, unknown>>,
    options?: {
      readonly tenantId?: string | undefined;
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal | undefined;
    },
  ): Promise<Result<Readonly<Record<string, unknown>>, PlatformFault>> {
    await Promise.resolve();
    if (options?.signal?.aborted === true) {
      return err(transientFault("QUERY_ABORTED", "Document put aborted."));
    }
    const txRes = this.#resolveTx(options?.tx);
    if (!txRes.ok) {
      return err(txRes.error);
    }
    const stored = structuredClone({
      ...document,
      id,
      ...(options?.tenantId === undefined ? {} : { tenantId: options.tenantId }),
    });
    this.#writeRow(txRes.value, collection, id, stored);
    return ok(structuredClone(stored));
  }

  async getDocument(
    collection: string,
    id: string,
    tenantId?: string,
    options?: {
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal | undefined;
    },
  ): Promise<Result<Readonly<Record<string, unknown>> | null, PlatformFault>> {
    return this.findById(collection, id, {
      ...(tenantId === undefined ? {} : { tenantId }),
      ...(options?.tx === undefined ? {} : { tx: options.tx }),
      ...(options?.signal === undefined ? {} : { signal: options.signal }),
    });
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
    options?: {
      readonly tx?: TransactionHandle | undefined;
      readonly signal?: AbortSignal | undefined;
    },
  ): Promise<Result<boolean, PlatformFault>> {
    return this.hardDelete(collection, id, {
      ...(tenantId === undefined ? {} : { tenantId }),
      ...(options?.tx === undefined ? {} : { tx: options.tx }),
      ...(options?.signal === undefined ? {} : { signal: options.signal }),
    });
  }

  getRawRecord(collection: string, id: string): Readonly<Record<string, unknown>> | undefined {
    const row = this.#collections.get(collection)?.get(id);
    return row === undefined ? undefined : structuredClone(row);
  }

  async dispose(): Promise<void> {
    await Promise.resolve();
    this.#txStates.clear();
    this.#txStack.length = 0;
  }

  #resolveTx(explicitTx: TransactionHandle | undefined) {
    if (explicitTx !== undefined) {
      const entry = this.#txStates.get(explicitTx.id);
      if (entry === undefined) {
        return err(
          domainConflict("TRANSACTION_NOT_ACTIVE", `Transaction "${explicitTx.id}" is not active.`),
        );
      }
      return ok(entry);
    }
    const topId = this.#txStack.at(-1);
    if (topId === undefined) {
      return ok(null);
    }
    return ok(this.#txStates.get(topId) ?? null);
  }

  #removeActiveTx(txId: string): void {
    this.#txStates.delete(txId);
    const stackIdx = this.#txStack.lastIndexOf(txId);
    if (stackIdx !== -1) {
      this.#txStack.splice(stackIdx, 1);
    }
  }

  #readRow(
    tx: {
      readonly baseCollections: Map<string, Map<string, Record<string, unknown>>> | null;
      readonly rowDeltas: Map<string, Map<string, Record<string, unknown> | null>>;
    } | null,
    collection: string,
    id: string,
  ): Record<string, unknown> | undefined {
    if (tx !== null) {
      const deltaTable = tx.rowDeltas.get(collection);
      if (deltaTable?.has(id) === true) {
        const deltaRow = deltaTable.get(id);
        return deltaRow === null ? undefined : deltaRow;
      }
      const base = tx.baseCollections ?? this.#collections;
      return base.get(collection)?.get(id);
    }
    return this.#collections.get(collection)?.get(id);
  }

  #writeRow(
    tx: { readonly rowDeltas: Map<string, Map<string, Record<string, unknown> | null>> } | null,
    collection: string,
    id: string,
    row: Record<string, unknown>,
  ): void {
    if (tx !== null) {
      let deltaTable = tx.rowDeltas.get(collection);
      if (deltaTable === undefined) {
        deltaTable = new Map();
        tx.rowDeltas.set(collection, deltaTable);
      }
      deltaTable.set(id, row);
      return;
    }
    let table = this.#collections.get(collection);
    if (table === undefined) {
      table = new Map();
      this.#collections.set(collection, table);
    }
    table.set(id, row);
  }

  #deleteRow(
    tx: { readonly rowDeltas: Map<string, Map<string, Record<string, unknown> | null>> } | null,
    collection: string,
    id: string,
  ): void {
    if (tx !== null) {
      let deltaTable = tx.rowDeltas.get(collection);
      if (deltaTable === undefined) {
        deltaTable = new Map();
        tx.rowDeltas.set(collection, deltaTable);
      }
      deltaTable.set(id, null);
      return;
    }
    this.#collections.get(collection)?.delete(id);
  }

  #validateFencingToken(
    tx: { readonly fencingDeltas: Map<string, number> } | null,
    fencingKey: string | undefined,
    fencingToken: number | undefined,
  ): Result<void, PlatformFault> {
    if (fencingKey === undefined || fencingToken === undefined) {
      return ok(undefined);
    }
    if (!Number.isFinite(fencingToken)) {
      return err(
        domainConflict("STALE_FENCING_TOKEN", `Rejected invalid fencing token on "${fencingKey}".`),
      );
    }
    const committedWatermark = this.#fencingWatermarks.get(fencingKey) ?? 0;
    const txWatermark = tx?.fencingDeltas.get(fencingKey) ?? 0;
    const lastSeen = Math.max(committedWatermark, txWatermark);
    if (fencingToken < lastSeen) {
      return err(
        domainConflict(
          "STALE_FENCING_TOKEN",
          `Rejected stale write on "${fencingKey}": token ${fencingToken} < watermark ${lastSeen}.`,
        ),
      );
    }
    return ok(undefined);
  }

  #advanceFencingToken(
    tx: { readonly fencingDeltas: Map<string, number> } | null,
    fencingKey: string | undefined,
    fencingToken: number | undefined,
  ): void {
    if (fencingKey === undefined || fencingToken === undefined) {
      return;
    }
    if (tx !== null) {
      const current = tx.fencingDeltas.get(fencingKey) ?? 0;
      if (fencingToken > current) {
        tx.fencingDeltas.set(fencingKey, fencingToken);
      }
      return;
    }
    const current = this.#fencingWatermarks.get(fencingKey) ?? 0;
    if (fencingToken > current) {
      this.#fencingWatermarks.set(fencingKey, fencingToken);
    }
  }

  #filterRows(
    tx: {
      readonly baseCollections: Map<string, Map<string, Record<string, unknown>>> | null;
      readonly rowDeltas: Map<string, Map<string, Record<string, unknown> | null>>;
    } | null,
    collection: string,
    options?: QueryOptions<Readonly<Record<string, unknown>>> & { readonly tenantId?: string },
  ): Array<Record<string, unknown>> {
    const merged = new Map<string, Record<string, unknown>>();
    const baseSource = tx === null ? this.#collections : (tx.baseCollections ?? this.#collections);
    const baseTable = baseSource.get(collection);
    if (baseTable !== undefined) {
      for (const [id, row] of baseTable) {
        merged.set(id, row);
      }
    }
    if (tx !== null) {
      const deltaTable = tx.rowDeltas.get(collection);
      if (deltaTable !== undefined) {
        for (const [id, row] of deltaTable) {
          if (row === null) {
            merged.delete(id);
          } else {
            merged.set(id, row);
          }
        }
      }
    }

    const matched: Array<Record<string, unknown>> = [];
    for (const row of merged.values()) {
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

  static #compareOrdered(left: unknown, right: unknown): number | null {
    if (typeof left === "number" && typeof right === "number") {
      if (Number.isNaN(left) || Number.isNaN(right)) {
        return null;
      }
      if (left < right) {
        return -1;
      }
      return left > right ? 1 : 0;
    }
    if (typeof left === "string" && typeof right === "string") {
      if (
        InMemoryDatabaseAdapter.#ISO_DATE_PATTERN.test(left) &&
        InMemoryDatabaseAdapter.#ISO_DATE_PATTERN.test(right)
      ) {
        const lTime = Date.parse(left);
        const rTime = Date.parse(right);
        if (Number.isFinite(lTime) && Number.isFinite(rTime)) {
          if (lTime < rTime) {
            return -1;
          }
          return lTime > rTime ? 1 : 0;
        }
      }
      if (left < right) {
        return -1;
      }
      return left > right ? 1 : 0;
    }
    if (left instanceof Date && right instanceof Date) {
      const lTime = left.getTime();
      const rTime = right.getTime();
      if (Number.isNaN(lTime) || Number.isNaN(rTime)) {
        return null;
      }
      if (lTime < rTime) {
        return -1;
      }
      return lTime > rTime ? 1 : 0;
    }
    return null;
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
        if (predicate.gt !== undefined) {
          const cmp = InMemoryDatabaseAdapter.#compareOrdered(value, predicate.gt);
          if (cmp === null || cmp <= 0) {
            return false;
          }
        }
        if (predicate.gte !== undefined) {
          const cmp = InMemoryDatabaseAdapter.#compareOrdered(value, predicate.gte);
          if (cmp === null || cmp < 0) {
            return false;
          }
        }
        if (predicate.lt !== undefined) {
          const cmp = InMemoryDatabaseAdapter.#compareOrdered(value, predicate.lt);
          if (cmp === null || cmp >= 0) {
            return false;
          }
        }
        if (predicate.lte !== undefined) {
          const cmp = InMemoryDatabaseAdapter.#compareOrdered(value, predicate.lte);
          if (cmp === null || cmp > 0) {
            return false;
          }
        }
        if (predicate.in !== undefined) {
          if (!Array.isArray(predicate.in) || !predicate.in.includes(value)) {
            return false;
          }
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

  static #cloneRowDeltas(
    source: Map<string, Map<string, Record<string, unknown> | null>>,
  ): Map<string, Map<string, Record<string, unknown> | null>> {
    const cloned = new Map<string, Map<string, Record<string, unknown> | null>>();
    for (const [colName, table] of source) {
      const tableClone = new Map<string, Record<string, unknown> | null>();
      for (const [rowId, row] of table) {
        tableClone.set(rowId, row === null ? null : structuredClone(row));
      }
      cloned.set(colName, tableClone);
    }
    return cloned;
  }

  static #cloneOutboxPatches(
    source: Map<string, Partial<OutboxMessageRecord>>,
  ): Map<string, Partial<OutboxMessageRecord>> {
    const cloned = new Map<string, Partial<OutboxMessageRecord>>();
    for (const [id, patch] of source) {
      cloned.set(id, structuredClone(patch));
    }
    return cloned;
  }

  static #deleteSavepointAndLater(savepoints: Map<string, unknown>, targetName: string): void {
    let deleting = false;
    for (const key of savepoints.keys()) {
      if (key === targetName) {
        deleting = true;
      }
      if (deleting) {
        savepoints.delete(key);
      }
    }
  }
}
