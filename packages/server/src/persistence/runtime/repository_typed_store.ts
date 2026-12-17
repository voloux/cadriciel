import { TraceContextPropagator } from "../../execution-context/index.js";
import { authorizationFault, err, ok } from "../../result-pipeline/index.js";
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
  readonly #collection: string;
  readonly #tenantScoped: boolean;
  readonly #schemaVersion: number;
  readonly #deps: RepositoryRuntimeDeps;
  readonly #cacheCoordinator?: MultiTierCacheCoordinator;
  readonly #encryption: FieldEncryptionTransform;
  readonly #consistencyRouter: ConsistencyRouter;
  readonly #guardrails: QueryGuardrails;

  constructor(config: RepositoryConfig<TRecord, unknown>, deps: RepositoryRuntimeDeps) {
    this.#collection = config.collection;
    this.#tenantScoped = config.tenantScoped ?? true;
    this.#schemaVersion = config.schemaVersion ?? 1;
    this.#deps = deps;
    this.#encryption = new FieldEncryptionTransform({
      ...(config.schema === undefined ? {} : { schema: config.schema }),
      ...(config.encryptedFields === undefined ? {} : { encryptedFields: config.encryptedFields }),
      ...(config.blindIndexedFields === undefined
        ? {}
        : { blindIndexedFields: config.blindIndexedFields }),
      ...(deps.crypto === undefined ? {} : { crypto: deps.crypto }),
    });
    this.#consistencyRouter = new ConsistencyRouter({
      ambientContext: deps.ambientContext,
      database: deps.database,
      clock: deps.clock,
      ...(deps.maxReplicaLagMs === undefined ? {} : { maxReplicaLagMs: deps.maxReplicaLagMs }),
    });
    this.#guardrails = new QueryGuardrails(config.maxPageSize ?? 100);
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
    const route = this.#consistencyRouter.resolve(options?.consistency, scopeKey);
    const signal = options?.signal ?? this.#deps.ambientContext.getCurrent()?.deadlineSignal;

    const loadFromDb = async (): Promise<Result<TRecord | null, PlatformFault>> => {
      const dbRes = await this.#deps.database.findById(this.#collection, id, {
        ...(tenantId === undefined ? {} : { tenantId }),
        consistency: route.target === "primary" ? "primary" : "eventual",
        ...(options?.includeDeleted === undefined
          ? {}
          : { includeDeleted: options.includeDeleted }),
        ...(signal === undefined ? {} : { signal }),
      });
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
      const decrypted = await this.#encryption.decryptRecord(dbRes.value, scopeKey);
      if (!decrypted.ok) {
        return err(decrypted.error);
      }
      return this.#castRecord(decrypted.value);
    };

    if (this.#cacheCoordinator !== undefined && options?.includeDeleted !== true) {
      return this.#cacheCoordinator.getOrLoad(cacheKey, loadFromDb, [
        scopeKey,
        `${this.#collection}:all`,
      ]);
    }
    return loadFromDb();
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

    const plainWhere =
      options?.where === undefined ? undefined : RepositoryTypedStore.#toPlainRecord(options.where);
    const rewrittenWhere = await this.#encryption.rewriteWhereForBlindIndex(plainWhere);
    if (!rewrittenWhere.ok) {
      return err(rewrittenWhere.error);
    }
    const scopeKey = `${this.#collection}:${tenantId ?? "global"}`;
    const route = this.#consistencyRouter.resolve(options?.consistency, scopeKey);
    const signal = options?.signal ?? this.#deps.ambientContext.getCurrent()?.deadlineSignal;

    const dbRes = await this.#deps.database.findMany(
      this.#collection,
      RepositoryTypedStore.#buildDbQueryOptions({
        options,
        rewrittenWhere: rewrittenWhere.value,
        consistency: route.target === "primary" ? "primary" : "eventual",
        limitOverride: guard.value.limit,
        tenantId,
        signal,
      }),
    );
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
    const plainWhere =
      options?.where === undefined ? undefined : RepositoryTypedStore.#toPlainRecord(options.where);
    const rewrittenWhere = await this.#encryption.rewriteWhereForBlindIndex(plainWhere);
    if (!rewrittenWhere.ok) {
      return err(rewrittenWhere.error);
    }
    const scopeKey = `${this.#collection}:${tenantId ?? "global"}`;
    const route = this.#consistencyRouter.resolve(options?.consistency, scopeKey);
    const signal = options?.signal ?? this.#deps.ambientContext.getCurrent()?.deadlineSignal;

    return this.#deps.database.sum(
      this.#collection,
      field,
      RepositoryTypedStore.#buildDbQueryOptions({
        options,
        rewrittenWhere: rewrittenWhere.value,
        consistency: route.target === "primary" ? "primary" : "eventual",
        tenantId,
        signal,
      }),
    );
  }

  async count(options?: QueryOptions<TRecord>): Promise<Result<number, PlatformFault>> {
    const tenantRes = this.#resolveTenantId();
    if (!tenantRes.ok) {
      return err(tenantRes.error);
    }
    const tenantId = tenantRes.value;
    const plainWhere =
      options?.where === undefined ? undefined : RepositoryTypedStore.#toPlainRecord(options.where);
    const rewrittenWhere = await this.#encryption.rewriteWhereForBlindIndex(plainWhere);
    if (!rewrittenWhere.ok) {
      return err(rewrittenWhere.error);
    }
    const scopeKey = `${this.#collection}:${tenantId ?? "global"}`;
    const route = this.#consistencyRouter.resolve(options?.consistency, scopeKey);
    const signal = options?.signal ?? this.#deps.ambientContext.getCurrent()?.deadlineSignal;

    return this.#deps.database.count(
      this.#collection,
      RepositoryTypedStore.#buildDbQueryOptions({
        options,
        rewrittenWhere: rewrittenWhere.value,
        consistency: route.target === "primary" ? "primary" : "eventual",
        tenantId,
        signal,
      }),
    );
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
    const encrypted = await this.#encryption.encryptRecord(enriched, scopeKey);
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

    this.#deps.ambientContext.recordWrite(scopeKey, this.#deps.clock.monotonicMs());
    const decrypted = await this.#encryption.decryptRecord(inserted.value, scopeKey);
    if (!decrypted.ok) {
      return err(decrypted.error);
    }
    const hydrated = this.#castRecord(decrypted.value);
    if (hydrated.ok && this.#cacheCoordinator !== undefined) {
      await this.#cacheCoordinator.invalidateKey(`${scopeKey}:id:${id}`);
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
    const nowIso = this.#deps.clock.nowIso();
    const encryptedPatch = await this.#encryption.encryptRecord(
      { ...RepositoryTypedStore.#toPlainRecord(patch), updatedAt: nowIso },
      scopeKey,
    );
    if (!encryptedPatch.ok) {
      return err(encryptedPatch.error);
    }
    const fencingToken =
      options?.fencingKey === undefined
        ? undefined
        : this.#deps.ambientContext.getFencingToken(options.fencingKey);
    const signal = options?.signal ?? this.#deps.ambientContext.getCurrent()?.deadlineSignal;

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

    this.#deps.ambientContext.recordWrite(scopeKey, this.#deps.clock.monotonicMs());
    if (this.#cacheCoordinator !== undefined) {
      await this.#cacheCoordinator.invalidateKey(`${scopeKey}:id:${id}`);
    }
    const decrypted = await this.#encryption.decryptRecord(updated.value, scopeKey);
    if (!decrypted.ok) {
      return err(decrypted.error);
    }
    return this.#castRecord(decrypted.value);
  }

  async softDelete(
    id: string,
    options?: { readonly signal?: AbortSignal },
  ): Promise<Result<boolean, PlatformFault>> {
    const tenantRes = this.#resolveTenantId();
    if (!tenantRes.ok) {
      return err(tenantRes.error);
    }
    const tenantId = tenantRes.value;
    const scopeKey = `${this.#collection}:${tenantId ?? "global"}`;
    const signal = options?.signal ?? this.#deps.ambientContext.getCurrent()?.deadlineSignal;
    const res = await this.#deps.database.softDelete(
      this.#collection,
      id,
      this.#deps.clock.nowIso(),
      {
        ...(tenantId === undefined ? {} : { tenantId }),
        ...(signal === undefined ? {} : { signal }),
      },
    );
    if (res.ok) {
      this.#deps.ambientContext.recordWrite(scopeKey, this.#deps.clock.monotonicMs());
      if (this.#cacheCoordinator !== undefined) {
        await this.#cacheCoordinator.invalidateKey(`${scopeKey}:id:${id}`);
      }
    }
    return res;
  }

  async hardDelete(
    id: string,
    options?: { readonly signal?: AbortSignal },
  ): Promise<Result<boolean, PlatformFault>> {
    const tenantRes = this.#resolveTenantId();
    if (!tenantRes.ok) {
      return err(tenantRes.error);
    }
    const tenantId = tenantRes.value;
    const scopeKey = `${this.#collection}:${tenantId ?? "global"}`;
    const signal = options?.signal ?? this.#deps.ambientContext.getCurrent()?.deadlineSignal;
    const res = await this.#deps.database.hardDelete(this.#collection, id, {
      ...(tenantId === undefined ? {} : { tenantId }),
      ...(signal === undefined ? {} : { signal }),
    });
    if (res.ok) {
      this.#deps.ambientContext.recordWrite(scopeKey, this.#deps.clock.monotonicMs());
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
            ...(options?.expectedVersion === undefined
              ? {}
              : { expectedVersion: options.expectedVersion }),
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
        maxAttempts: 8,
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

  #resolveTenantId(): Result<string | undefined, PlatformFault> {
    if (!this.#tenantScoped) {
      return ok(this.#deps.ambientContext.getCurrent()?.tenantId ?? undefined);
    }
    const res = this.#deps.ambientContext.requireTenantId();
    if (!res.ok) {
      return err(res.error);
    }
    return ok(res.value);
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
