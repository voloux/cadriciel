import { TraceContextPropagator } from "../../execution-context/index.js";
import {
  authorizationFault,
  domainConflict,
  err,
  ok,
  transientFault,
} from "../../result-pipeline/index.js";
import { MultiTierCacheCoordinator } from "../cache/multi_tier_cache_coordinator.js";
import { FieldEncryptionTransform } from "../encryption/field_encryption_transform.js";
import { ConsistencyRouter } from "../query/consistency_router.js";
import { QueryGuardrails } from "../query/query_guardrails.js";

import type { AggregateRoot } from "../../domain/index.js";
import type {
  ConsistencyTier,
  NativeEscapeHatchOptions,
  PaginatedResult,
  QueryOptions,
} from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { NumericKeys } from "../types/numeric_keys.js";
import type { RepositoryConfig } from "../types/repository_config.js";
import type { RepositoryRuntimeDeps } from "../types/repository_runtime_deps.js";
import type { TypedStore } from "../types/typed_store.js";

export class RepositoryTypedStore<TRecord extends object> implements TypedStore<TRecord> {
  static readonly #COLLECTION_NAME_PATTERN = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
  static readonly #DEFAULT_OUTBOX_MAX_ATTEMPTS = 8;
  static readonly #IMMUTABLE_SYSTEM_COLUMNS = new Set([
    "id",
    "tenantId",
    "createdAt",
    "schemaVersion",
    "version",
    "deletedAt",
  ]);

  readonly #collection: string;
  readonly #tenantScoped: boolean;
  readonly #schemaVersion: number;
  readonly #outboxMaxAttempts: number;
  readonly #fallbackToPrimaryOnReplicaError: boolean;
  readonly #deps: RepositoryRuntimeDeps;
  readonly #cacheCoordinator?: MultiTierCacheCoordinator;
  readonly #encryption: FieldEncryptionTransform;
  readonly #consistencyRouter: ConsistencyRouter;
  readonly #guardrails: QueryGuardrails;

  constructor(config: RepositoryConfig<TRecord, unknown>, deps: RepositoryRuntimeDeps) {
    if (!RepositoryTypedStore.#COLLECTION_NAME_PATTERN.test(config.collection)) {
      throw new RangeError(
        `Invalid repository collection name "${config.collection}". Collection names must be non-empty SQL-safe identifiers matching /^[a-zA-Z_][a-zA-Z0-9_]*$/.`,
      );
    }
    this.#collection = config.collection;
    this.#tenantScoped = config.tenantScoped ?? true;
    this.#schemaVersion = config.schemaVersion ?? 1;
    const rawOutboxAttempts = config.outboxMaxAttempts;
    this.#outboxMaxAttempts =
      rawOutboxAttempts !== undefined &&
      Number.isFinite(rawOutboxAttempts) &&
      Number.isInteger(rawOutboxAttempts) &&
      rawOutboxAttempts >= 1
        ? rawOutboxAttempts
        : RepositoryTypedStore.#DEFAULT_OUTBOX_MAX_ATTEMPTS;
    this.#fallbackToPrimaryOnReplicaError =
      config.fallbackToPrimaryOnReplicaError ?? deps.fallbackToPrimaryOnReplicaError ?? false;
    this.#deps = deps;
    this.#encryption = new FieldEncryptionTransform({
      ...(config.schema === undefined ? {} : { schema: config.schema }),
      ...(config.encryptedFields === undefined ? {} : { encryptedFields: config.encryptedFields }),
      ...(config.blindIndexedFields === undefined
        ? {}
        : { blindIndexedFields: config.blindIndexedFields }),
      ...(config.encryptionProfile === undefined
        ? {}
        : { encryptionProfile: config.encryptionProfile }),
      ...(config.blindIndexProfile === undefined
        ? {}
        : { blindIndexProfile: config.blindIndexProfile }),
      ...(config.blindIndexScopeMode === undefined
        ? {}
        : { blindIndexScopeMode: config.blindIndexScopeMode }),
      ...(config.strictDecrypt === undefined ? {} : { strictDecrypt: config.strictDecrypt }),
      ...(deps.crypto === undefined ? {} : { crypto: deps.crypto }),
    });
    const sessionStickinessTtlMs = config.sessionStickinessTtlMs ?? deps.sessionStickinessTtlMs;
    this.#consistencyRouter = new ConsistencyRouter({
      ambientContext: deps.ambientContext,
      database: deps.database,
      clock: deps.clock,
      ...(deps.maxReplicaLagMs === undefined ? {} : { maxReplicaLagMs: deps.maxReplicaLagMs }),
      ...(sessionStickinessTtlMs === undefined ? {} : { sessionStickinessTtlMs }),
    });
    this.#guardrails =
      config.queryGuardrails === undefined
        ? new QueryGuardrails(config.maxPageSize ?? 100)
        : new QueryGuardrails({
            ...(config.maxPageSize === undefined ? {} : { maxPageSize: config.maxPageSize }),
            ...config.queryGuardrails,
          });
    if (config.cache !== undefined && config.cache.mode !== "none") {
      this.#cacheCoordinator = new MultiTierCacheCoordinator({
        policy: config.cache,
        clock: deps.clock,
        ambientContext: deps.ambientContext,
        ...(deps.cache === undefined ? {} : { l2: deps.cache }),
      });
    }
  }

  async findById(
    id: string,
    options?: {
      readonly consistency?: ConsistencyTier;
      readonly includeDeleted?: boolean;
      readonly signal?: AbortSignal;
    },
  ): Promise<Result<TRecord | null, PlatformFault>> {
    const tenantRes = this.#resolveTenantId();
    if (!tenantRes.ok) {
      return err(tenantRes.error);
    }
    const tenantId = tenantRes.value;
    const scopeKey = `${this.#collection}:${tenantId ?? "global"}`;
    const cacheKey = `${scopeKey}:id:${id}`;
    const route = this.#resolveRoute(options?.consistency, scopeKey);
    const callerSignal = options?.signal ?? this.#deps.ambientContext.getCurrent()?.deadlineSignal;

    const loadFromDb = async (
      loadSignal: AbortSignal | undefined,
    ): Promise<Result<TRecord | null, PlatformFault>> => {
      const targetConsistency: ConsistencyTier =
        route.target === "primary" ? "primary" : "eventual";
      const baseDbOptions = {
        ...(tenantId === undefined ? {} : { tenantId }),
        consistency: targetConsistency,
        ...(options?.includeDeleted === undefined
          ? {}
          : { includeDeleted: options.includeDeleted }),
        ...(loadSignal === undefined ? {} : { signal: loadSignal }),
      };
      let dbRes = await this.#deps.database.findById(this.#collection, id, baseDbOptions);
      if (
        !dbRes.ok &&
        route.target === "replica" &&
        this.#shouldFallbackToPrimary(dbRes.error, loadSignal)
      ) {
        dbRes = await this.#deps.database.findById(this.#collection, id, {
          ...baseDbOptions,
          consistency: "primary",
        });
      }
      if (!dbRes.ok) {
        return err(dbRes.error);
      }
      if (dbRes.value === null) {
        return ok(null);
      }
      if (this.#tenantScoped && dbRes.value["tenantId"] !== tenantId) {
        return err(
          authorizationFault(
            "TENANT_ISOLATION_VIOLATION",
            `Returned record "${id}" failed tenant ownership verification.`,
          ),
        );
      }
      const decrypted = await this.#encryption.decryptRecord(dbRes.value, scopeKey, id);
      if (!decrypted.ok) {
        return err(decrypted.error);
      }
      return this.#castRecord(decrypted.value);
    };

    const bypassCache =
      options?.includeDeleted === true ||
      options?.consistency === "primary" ||
      route.target === "primary";

    if (this.#cacheCoordinator !== undefined && !bypassCache) {
      if (RepositoryTypedStore.#isSignalAborted(callerSignal)) {
        return err(transientFault("QUERY_ABORTED", "Database query aborted by AbortSignal."));
      }
      try {
        return await this.#cacheCoordinator.getOrLoad(
          cacheKey,
          async () => loadFromDb(this.#deps.ambientContext.getCurrent()?.deadlineSignal),
          [scopeKey, `${this.#collection}:all`],
          callerSignal === undefined ? undefined : { signal: callerSignal },
        );
      } catch (error: unknown) {
        if (RepositoryTypedStore.#isSignalAborted(callerSignal)) {
          return err(transientFault("QUERY_ABORTED", "Database query aborted by AbortSignal."));
        }
        throw error;
      }
    }
    return loadFromDb(callerSignal);
  }

  async findMany(
    options?: QueryOptions<TRecord>,
  ): Promise<Result<PaginatedResult<TRecord>, PlatformFault>> {
    const tenantRes = this.#resolveTenantId();
    if (!tenantRes.ok) {
      return err(tenantRes.error);
    }
    const tenantId = tenantRes.value;
    const guard = this.#guardrails.validateListQuery(options, this.#tenantScoped);
    if (!guard.ok) {
      return err(guard.error);
    }

    const scopeKey = `${this.#collection}:${tenantId ?? "global"}`;
    const plainWhere =
      options?.where === undefined ? undefined : RepositoryTypedStore.#toPlainRecord(options.where);
    const rewrittenWhere = await this.#encryption.rewriteWhereForBlindIndex(plainWhere, scopeKey);
    if (!rewrittenWhere.ok) {
      return err(rewrittenWhere.error);
    }
    const route = this.#resolveRoute(options?.consistency, scopeKey);
    const signal = options?.signal ?? this.#deps.ambientContext.getCurrent()?.deadlineSignal;

    const dbOptions = RepositoryTypedStore.#buildDbQueryOptions({
      options,
      rewrittenWhere: rewrittenWhere.value,
      consistency: route.target === "primary" ? "primary" : "eventual",
      limitOverride: guard.value.limit,
      tenantId,
      signal,
    });
    let dbRes = await this.#deps.database.findMany(this.#collection, dbOptions);
    if (
      !dbRes.ok &&
      route.target === "replica" &&
      this.#shouldFallbackToPrimary(dbRes.error, signal)
    ) {
      dbRes = await this.#deps.database.findMany(this.#collection, {
        ...dbOptions,
        consistency: "primary",
      });
    }
    if (!dbRes.ok) {
      return err(dbRes.error);
    }

    const decryptedResults = await Promise.all(
      dbRes.value.items.map(async (row) => {
        if (this.#tenantScoped && row["tenantId"] !== tenantId) {
          return err(
            authorizationFault(
              "TENANT_ISOLATION_VIOLATION",
              "Query result contained a record owned by a different tenant.",
            ),
          );
        }
        const dec = await this.#encryption.decryptRecord(row, scopeKey);
        if (!dec.ok) {
          return err(dec.error);
        }
        return this.#castRecord(dec.value);
      }),
    );

    const hydrated: TRecord[] = [];
    for (const item of decryptedResults) {
      if (!item.ok) {
        return err(item.error);
      }
      hydrated.push(item.value);
    }

    return ok({
      items: hydrated,
      nextCursor: dbRes.value.nextCursor,
      hasMore: dbRes.value.hasMore,
    });
  }

  async sum(
    field: NumericKeys<TRecord> & string,
    options?: QueryOptions<TRecord>,
  ): Promise<Result<number, PlatformFault>> {
    const tenantRes = this.#resolveTenantId();
    if (!tenantRes.ok) {
      return err(tenantRes.error);
    }
    const tenantId = tenantRes.value;
    const guard = this.#guardrails.validateAggregateQuery(options, this.#tenantScoped);
    if (!guard.ok) {
      return err(guard.error);
    }
    const scopeKey = `${this.#collection}:${tenantId ?? "global"}`;
    const plainWhere =
      options?.where === undefined ? undefined : RepositoryTypedStore.#toPlainRecord(options.where);
    const rewrittenWhere = await this.#encryption.rewriteWhereForBlindIndex(plainWhere, scopeKey);
    if (!rewrittenWhere.ok) {
      return err(rewrittenWhere.error);
    }
    const route = this.#resolveRoute(options?.consistency, scopeKey);
    const signal = options?.signal ?? this.#deps.ambientContext.getCurrent()?.deadlineSignal;

    const dbOptions = RepositoryTypedStore.#buildDbQueryOptions({
      options,
      rewrittenWhere: rewrittenWhere.value,
      consistency: route.target === "primary" ? "primary" : "eventual",
      tenantId,
      signal,
    });
    const dbRes = await this.#deps.database.sum(this.#collection, field, dbOptions);
    if (
      !dbRes.ok &&
      route.target === "replica" &&
      this.#shouldFallbackToPrimary(dbRes.error, signal)
    ) {
      return this.#deps.database.sum(this.#collection, field, {
        ...dbOptions,
        consistency: "primary",
      });
    }
    return dbRes;
  }

  async count(options?: QueryOptions<TRecord>): Promise<Result<number, PlatformFault>> {
    const tenantRes = this.#resolveTenantId();
    if (!tenantRes.ok) {
      return err(tenantRes.error);
    }
    const tenantId = tenantRes.value;
    const guard = this.#guardrails.validateAggregateQuery(options, this.#tenantScoped);
    if (!guard.ok) {
      return err(guard.error);
    }
    const scopeKey = `${this.#collection}:${tenantId ?? "global"}`;
    const plainWhere =
      options?.where === undefined ? undefined : RepositoryTypedStore.#toPlainRecord(options.where);
    const rewrittenWhere = await this.#encryption.rewriteWhereForBlindIndex(plainWhere, scopeKey);
    if (!rewrittenWhere.ok) {
      return err(rewrittenWhere.error);
    }
    const route = this.#resolveRoute(options?.consistency, scopeKey);
    const signal = options?.signal ?? this.#deps.ambientContext.getCurrent()?.deadlineSignal;

    const dbOptions = RepositoryTypedStore.#buildDbQueryOptions({
      options,
      rewrittenWhere: rewrittenWhere.value,
      consistency: route.target === "primary" ? "primary" : "eventual",
      tenantId,
      signal,
    });
    const dbRes = await this.#deps.database.count(this.#collection, dbOptions);
    if (
      !dbRes.ok &&
      route.target === "replica" &&
      this.#shouldFallbackToPrimary(dbRes.error, signal)
    ) {
      return this.#deps.database.count(this.#collection, { ...dbOptions, consistency: "primary" });
    }
    return dbRes;
  }

  async insert(
    record: TRecord,
    options?: { readonly fencingKey?: string; readonly signal?: AbortSignal },
  ): Promise<Result<TRecord, PlatformFault>> {
    const tenantRes = this.#resolveTenantId();
    if (!tenantRes.ok) {
      return err(tenantRes.error);
    }
    const tenantId = tenantRes.value;
    const nowIso = this.#deps.clock.nowIso();
    const rawRecord = RepositoryTypedStore.#toPlainRecord(record);
    const id =
      typeof rawRecord["id"] === "string" && rawRecord["id"].length > 0
        ? rawRecord["id"]
        : this.#deps.ids.nextId();
    const enriched: Record<string, unknown> = {
      ...rawRecord,
      id,
      ...(tenantId === undefined ? {} : { tenantId }),
      createdAt: rawRecord["createdAt"] ?? nowIso,
      updatedAt: nowIso,
      version: typeof rawRecord["version"] === "number" ? rawRecord["version"] : 1,
      schemaVersion: this.#schemaVersion,
      deletedAt: null,
    };

    const scopeKey = `${this.#collection}:${tenantId ?? "global"}`;
    const encrypted = await this.#encryption.encryptRecord(enriched, scopeKey, id);
    if (!encrypted.ok) {
      return err(encrypted.error);
    }

    const fencingToken =
      options?.fencingKey === undefined
        ? undefined
        : this.#deps.ambientContext.getFencingToken(options.fencingKey);
    const signal = options?.signal ?? this.#deps.ambientContext.getCurrent()?.deadlineSignal;

    const inserted = await this.#deps.database.insert(this.#collection, encrypted.value, {
      ...(options?.fencingKey === undefined ? {} : { fencingKey: options.fencingKey }),
      ...(fencingToken === undefined ? {} : { fencingToken }),
      ...(signal === undefined ? {} : { signal }),
    });
    if (!inserted.ok) {
      return err(inserted.error);
    }

    this.#recordWrite(scopeKey);
    const cacheKey = `${scopeKey}:id:${id}`;
    if (this.#cacheCoordinator !== undefined) {
      await this.#cacheCoordinator.invalidateKey(cacheKey);
    }

    const decrypted = await this.#encryption.decryptRecord(inserted.value, scopeKey, id);
    if (!decrypted.ok) {
      return err(decrypted.error);
    }
    const hydrated = this.#castRecord(decrypted.value);
    if (hydrated.ok && this.#cacheCoordinator?.mode === "write-through") {
      await this.#cacheCoordinator.writeThrough(cacheKey, hydrated, [
        scopeKey,
        `${this.#collection}:all`,
      ]);
    }
    return hydrated;
  }

  async update(
    id: string,
    patch: Partial<TRecord>,
    options?: {
      readonly expectedVersion?: number;
      readonly fencingKey?: string;
      readonly signal?: AbortSignal;
    },
  ): Promise<Result<TRecord, PlatformFault>> {
    const tenantRes = this.#resolveTenantId();
    if (!tenantRes.ok) {
      return err(tenantRes.error);
    }
    const tenantId = tenantRes.value;
    const scopeKey = `${this.#collection}:${tenantId ?? "global"}`;
    const signal = options?.signal ?? this.#deps.ambientContext.getCurrent()?.deadlineSignal;

    const existingRes = await this.#deps.database.findById(this.#collection, id, {
      ...(tenantId === undefined ? {} : { tenantId }),
      consistency: "primary",
      includeDeleted: true,
      ...(signal === undefined ? {} : { signal }),
    });
    if (!existingRes.ok) {
      return err(existingRes.error);
    }
    if (existingRes.value !== null) {
      if (this.#tenantScoped && existingRes.value["tenantId"] !== tenantId) {
        return err(
          authorizationFault(
            "TENANT_ISOLATION_VIOLATION",
            `Record "${id}" failed tenant ownership verification prior to update.`,
          ),
        );
      }
      if (existingRes.value["deletedAt"] !== null && existingRes.value["deletedAt"] !== undefined) {
        return err(
          domainConflict(
            "RECORD_DELETED",
            `Cannot update soft-deleted record "${id}" in "${this.#collection}".`,
          ),
        );
      }
    }

    const nowIso = this.#deps.clock.nowIso();
    const sanitizedPatch = RepositoryTypedStore.#stripImmutableColumns(patch);
    sanitizedPatch["updatedAt"] = nowIso;

    const encryptedPatch = await this.#encryption.encryptRecord(sanitizedPatch, scopeKey, id);
    if (!encryptedPatch.ok) {
      return err(encryptedPatch.error);
    }
    const fencingToken =
      options?.fencingKey === undefined
        ? undefined
        : this.#deps.ambientContext.getFencingToken(options.fencingKey);

    const updated = await this.#deps.database.update(this.#collection, id, encryptedPatch.value, {
      ...(tenantId === undefined ? {} : { tenantId }),
      ...(options?.expectedVersion === undefined
        ? {}
        : { expectedVersion: options.expectedVersion }),
      ...(options?.fencingKey === undefined ? {} : { fencingKey: options.fencingKey }),
      ...(fencingToken === undefined ? {} : { fencingToken }),
      ...(signal === undefined ? {} : { signal }),
    });
    if (!updated.ok) {
      return err(updated.error);
    }

    if (this.#tenantScoped && updated.value["tenantId"] !== tenantId) {
      return err(
        authorizationFault(
          "TENANT_ISOLATION_VIOLATION",
          `Updated record "${id}" failed tenant ownership verification.`,
        ),
      );
    }
    if (updated.value["deletedAt"] !== null && updated.value["deletedAt"] !== undefined) {
      return err(
        domainConflict(
          "RECORD_DELETED",
          `Cannot update soft-deleted record "${id}" in "${this.#collection}".`,
        ),
      );
    }

    this.#recordWrite(scopeKey);
    const cacheKey = `${scopeKey}:id:${id}`;
    if (this.#cacheCoordinator !== undefined) {
      await this.#cacheCoordinator.invalidateKey(cacheKey);
    }

    const decrypted = await this.#encryption.decryptRecord(updated.value, scopeKey, id);
    if (!decrypted.ok) {
      return err(decrypted.error);
    }
    const hydrated = this.#castRecord(decrypted.value);
    if (hydrated.ok && this.#cacheCoordinator?.mode === "write-through") {
      await this.#cacheCoordinator.writeThrough(cacheKey, hydrated, [
        scopeKey,
        `${this.#collection}:all`,
      ]);
    }
    return hydrated;
  }

  async softDelete(
    id: string,
    options?: {
      readonly expectedVersion?: number;
      readonly fencingKey?: string;
      readonly signal?: AbortSignal;
    },
  ): Promise<Result<boolean, PlatformFault>> {
    const tenantRes = this.#resolveTenantId();
    if (!tenantRes.ok) {
      return err(tenantRes.error);
    }
    const tenantId = tenantRes.value;
    const scopeKey = `${this.#collection}:${tenantId ?? "global"}`;
    const fencingToken =
      options?.fencingKey === undefined
        ? undefined
        : this.#deps.ambientContext.getFencingToken(options.fencingKey);
    const signal = options?.signal ?? this.#deps.ambientContext.getCurrent()?.deadlineSignal;
    const res = await this.#deps.database.softDelete(
      this.#collection,
      id,
      this.#deps.clock.nowIso(),
      {
        ...(tenantId === undefined ? {} : { tenantId }),
        ...(options?.expectedVersion === undefined
          ? {}
          : { expectedVersion: options.expectedVersion }),
        ...(options?.fencingKey === undefined ? {} : { fencingKey: options.fencingKey }),
        ...(fencingToken === undefined ? {} : { fencingToken }),
        ...(signal === undefined ? {} : { signal }),
      },
    );
    if (res.ok && res.value) {
      this.#recordWrite(scopeKey);
      if (this.#cacheCoordinator !== undefined) {
        await this.#cacheCoordinator.invalidateKey(`${scopeKey}:id:${id}`);
      }
    }
    return res;
  }

  async hardDelete(
    id: string,
    options?: {
      readonly expectedVersion?: number;
      readonly fencingKey?: string;
      readonly signal?: AbortSignal;
    },
  ): Promise<Result<boolean, PlatformFault>> {
    const tenantRes = this.#resolveTenantId();
    if (!tenantRes.ok) {
      return err(tenantRes.error);
    }
    const tenantId = tenantRes.value;
    const scopeKey = `${this.#collection}:${tenantId ?? "global"}`;
    const fencingToken =
      options?.fencingKey === undefined
        ? undefined
        : this.#deps.ambientContext.getFencingToken(options.fencingKey);
    const signal = options?.signal ?? this.#deps.ambientContext.getCurrent()?.deadlineSignal;
    const res = await this.#deps.database.hardDelete(this.#collection, id, {
      ...(tenantId === undefined ? {} : { tenantId }),
      ...(options?.expectedVersion === undefined
        ? {}
        : { expectedVersion: options.expectedVersion }),
      ...(options?.fencingKey === undefined ? {} : { fencingKey: options.fencingKey }),
      ...(fencingToken === undefined ? {} : { fencingToken }),
      ...(signal === undefined ? {} : { signal }),
    });
    if (res.ok && res.value) {
      this.#recordWrite(scopeKey);
      if (this.#cacheCoordinator !== undefined) {
        await this.#cacheCoordinator.invalidateKey(`${scopeKey}:id:${id}`);
      }
    }
    return res;
  }

  async saveAggregate(
    aggregate: AggregateRoot<string, Readonly<Record<string, unknown>>>,
    record: TRecord,
    options?: {
      readonly isNew?: boolean;
      readonly expectedVersion?: number;
      readonly fencingKey?: string;
      readonly eventTopic?: string;
      readonly signal?: AbortSignal;
    },
  ): Promise<Result<TRecord, PlatformFault>> {
    const saved =
      options?.isNew === true
        ? await this.insert(record, {
            ...(options.fencingKey === undefined ? {} : { fencingKey: options.fencingKey }),
            ...(options.signal === undefined ? {} : { signal: options.signal }),
          })
        : await this.update(aggregate.id, record, {
            expectedVersion: options?.expectedVersion ?? aggregate.version,
            ...(options?.fencingKey === undefined ? {} : { fencingKey: options.fencingKey }),
            ...(options?.signal === undefined ? {} : { signal: options.signal }),
          });
    if (!saved.ok) {
      return err(saved.error);
    }

    const pendingEvents = aggregate.peekEvents();
    const frame = this.#deps.ambientContext.getCurrent();
    const activeTx = frame?.activeTransaction ?? null;
    if (pendingEvents.length > 0) {
      const headers: Record<string, string> =
        frame === undefined ? {} : { ...TraceContextPropagator.serialize(frame) };
      const outboxBatch = pendingEvents.map((domainEvent) => ({
        id: domainEvent.eventId,
        topic: options?.eventTopic ?? `${this.#collection}.${domainEvent.eventType}`,
        kind: "event" as const,
        payload: domainEvent,
        headers,
        partitionKey: aggregate.id,
        attempts: 0,
        maxAttempts: this.#outboxMaxAttempts,
        status: "pending" as const,
        createdAtMs: this.#deps.clock.nowMs(),
      }));
      if (activeTx !== null) {
        for (const outboxRecord of outboxBatch) {
          activeTx.stageOutboxMessage(outboxRecord);
        }
        activeTx.onCommit(() => {
          aggregate.clearEvents();
        });
      } else {
        const appended = await this.#deps.database.appendOutboxMessages(outboxBatch);
        if (!appended.ok) {
          return err(appended.error);
        }
        aggregate.clearEvents();
      }
    }
    return saved;
  }

  async withNative<TResult>(
    options: NativeEscapeHatchOptions,
    fn: (nativeClient: unknown) => Promise<TResult>,
  ): Promise<Result<TResult, PlatformFault>> {
    const attested: unknown = options.tenantScopeAttested;
    if (attested !== true) {
      return err(
        authorizationFault(
          "TENANT_SCOPE_ATTESTATION_REQUIRED",
          "Native escape hatch requires explicit runtime tenantScopeAttested: true.",
        ),
      );
    }
    const tenantRes = this.#resolveTenantId();
    if (!tenantRes.ok) {
      return err(tenantRes.error);
    }
    const signal = options.signal ?? this.#deps.ambientContext.getCurrent()?.deadlineSignal;
    const execute = async (): Promise<Result<TResult, PlatformFault>> =>
      this.#deps.database.withNative(
        { ...options, ...(signal === undefined ? {} : { signal }) },
        fn,
      );

    if (this.#deps.instrumentor !== undefined) {
      return this.#deps.instrumentor.traceResult(
        {
          layer: "persistence.native",
          operation: `${options.vendor}.${options.operation}`,
          attributes: { collection: this.#collection, vendor: options.vendor },
        },
        execute,
      );
    }
    return execute();
  }

  async drainCache(): Promise<void> {
    if (this.#cacheCoordinator !== undefined) {
      await this.#cacheCoordinator.drain();
    }
  }

  #resolveTenantId(): Result<string | undefined, PlatformFault> {
    if (!this.#tenantScoped) {
      return ok(undefined);
    }
    const res = this.#deps.ambientContext.requireTenantId();
    if (!res.ok) {
      return err(res.error);
    }
    return ok(res.value);
  }

  #recordWrite(scopeKey: string): void {
    const nowMs = this.#deps.clock.monotonicMs();
    this.#deps.ambientContext.recordWrite(scopeKey, nowMs);
    const sessionKey = this.#deps.ambientContext.getCurrent()?.actor?.subjectId;
    if (sessionKey !== undefined && sessionKey.length > 0) {
      this.#consistencyRouter.recordSessionWrite(sessionKey, scopeKey, nowMs);
    }
  }

  #resolveRoute(
    consistency: ConsistencyTier | undefined,
    scopeKey: string,
  ): {
    readonly target: "primary" | "replica";
    readonly replicaLagMs: number;
    readonly lagExceeded: boolean;
  } {
    const sessionKey = this.#deps.ambientContext.getCurrent()?.actor?.subjectId;
    return this.#consistencyRouter.resolve(
      consistency,
      scopeKey,
      sessionKey === undefined ? undefined : { sessionKey },
    );
  }

  #shouldFallbackToPrimary(error: PlatformFault, signal: AbortSignal | undefined): boolean {
    return (
      this.#fallbackToPrimaryOnReplicaError &&
      error.faultClass === "TransientInfrastructureFault" &&
      error.retryable &&
      error.code !== "QUERY_ABORTED" &&
      !RepositoryTypedStore.#isSignalAborted(signal)
    );
  }

  static #isSignalAborted(signal: AbortSignal | undefined): boolean {
    return signal?.aborted === true;
  }

  #castRecord(value: Readonly<Record<string, unknown>>): Result<TRecord, PlatformFault> {
    const isRecord = (_val: unknown): _val is TRecord => this.#collection.length > 0;
    if (isRecord(value)) {
      return ok(value);
    }
    return err(authorizationFault("INVALID_RECORD", "Failed to hydrate repository record."));
  }

  static #toPlainRecord(value: object): Record<string, unknown> {
    return Object.fromEntries(Object.entries(value));
  }

  static #stripImmutableColumns(patch: object): Record<string, unknown> {
    const sanitized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(patch)) {
      if (!RepositoryTypedStore.#IMMUTABLE_SYSTEM_COLUMNS.has(key)) {
        sanitized[key] = value;
      }
    }
    return sanitized;
  }

  static #buildDbQueryOptions<T extends object>(params: {
    readonly options: QueryOptions<T> | undefined;
    readonly rewrittenWhere: Readonly<Record<string, unknown>> | undefined;
    readonly consistency: ConsistencyTier;
    readonly limitOverride?: number;
    readonly tenantId: string | undefined;
    readonly signal: AbortSignal | undefined;
  }): QueryOptions<Readonly<Record<string, unknown>>> & { readonly tenantId?: string } {
    const { options, rewrittenWhere, consistency, limitOverride, tenantId, signal } = params;
    const limit = limitOverride ?? options?.limit;
    return {
      ...(rewrittenWhere === undefined ? {} : { where: rewrittenWhere }),
      consistency,
      ...(options?.cursor === undefined ? {} : { cursor: options.cursor }),
      ...(limit === undefined ? {} : { limit }),
      ...(options?.orderBy === undefined ? {} : { orderBy: options.orderBy }),
      ...(options?.includeDeleted === undefined ? {} : { includeDeleted: options.includeDeleted }),
      ...(options?.allowFullScan === undefined ? {} : { allowFullScan: options.allowFullScan }),
      ...(options?.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }),
      ...(tenantId === undefined ? {} : { tenantId }),
      ...(signal === undefined ? {} : { signal }),
    };
  }
}
