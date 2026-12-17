# Persistence, Repositories, and Multi-Tier Caching

Layer 5 of `@voloux/server` provides the repository runtime, multi-tier caching, query guardrails, consistency routing, and envelope field encryption exported from `@voloux/server/persistence`. It operates inside the Node.js runtime above Layer 6 storage adapters and below Layer 4 internal services. Every repository enforces tenant isolation, typed persistence, and fail-closed security defaults across read, write, and native escape-hatch paths.

## Responsibilities

- **Repository definition and typed storage:** Defines singleton repository descriptors through `defineRepository` and executes tenant-scoped CRUD, aggregate persistence, and transactional outbox staging through `RepositoryTypedStore`.
- **Multi-tier caching and stampede control:** Coordinates an in-process L1 `BoundedLruCache` with an optional L2 `KeyValueCachePort` through `MultiTierCacheCoordinator` and `SingleflightGroup`, supporting stale-while-revalidate refreshes, negative caching, and transaction-aware invalidation.
- **Fail-closed field encryption and blind indexing:** Encrypts marked fields with authenticated additional data (AAD) bound to record identity and rewrites equality or membership queries onto blind-index columns through `FieldEncryptionTransform`.
- **Consistency routing and replica stickiness:** Selects primary or replica read targets in `ConsistencyRouter` based on requested consistency tier, observed replica lag, active transactions, and session write stickiness.
- **Query guardrails:** Rejects unbounded full-table scans, excessive page sizes, oversized `in` lists, forbidden operators, disallowed sort fields, and invalid query timeouts through `QueryGuardrails`.

## Usage

Define a tenant-scoped repository with field encryption, blind indexing, write-through caching, and query guardrails, or instantiate `FieldEncryptionTransform` and `MultiTierCacheCoordinator` directly for key rotation and custom read paths.

```ts
import {
  defineRepository,
  FieldEncryptionTransform,
  MultiTierCacheCoordinator,
} from "@voloux/server/persistence";

import type { RepositoryRuntimeDeps, TypedStore } from "@voloux/server/persistence";

interface AccountRecord {
  readonly id: string;
  readonly email: string;
  readonly balanceCents: number;
  readonly tenantId?: string;
}

export const AccountRepository = defineRepository<
  AccountRecord,
  {
    readonly getById: TypedStore<AccountRecord>["findById"];
    readonly findByEmail: (email: string) => ReturnType<TypedStore<AccountRecord>["findMany"]>;
  }
>({
  collection: "accounts",
  tenantScoped: true,
  encryptedFields: ["email"],
  blindIndexedFields: ["email"],
  strictDecrypt: true,
  cache: {
    mode: "write-through",
    ttlMs: 30_000,
    staleWhileRevalidateMs: 60_000,
    negativeCacheTtlMs: 5_000,
    l2FailureMode: "degrade",
  },
  queryGuardrails: {
    maxPageSize: 100,
    defaultPageSize: 25,
    maxInClauseSize: 50,
    forbiddenOperators: ["contains"],
  },
  methods: ({ store }) => ({
    getById: (id) => store.findById(id, { consistency: "readYourWrites" }),
    findByEmail: (email) => store.findMany({ where: { email }, limit: 10 }),
  }),
});

export async function rotateAndDrain(
  deps: RepositoryRuntimeDeps,
  storedRow: Readonly<Record<string, unknown>>,
): Promise<readonly string[]> {
  const transform = new FieldEncryptionTransform({
    encryptedFields: ["email"],
    ...(deps.crypto === undefined ? {} : { crypto: deps.crypto }),
  });
  const rotated = await transform.reEncryptStaleFields(storedRow, "accounts:tenant-a");

  const coordinator = new MultiTierCacheCoordinator({
    policy: { mode: "cache-aside", ttlMs: 30_000, l2FailureMode: "degrade" },
    clock: deps.clock,
    ambientContext: deps.ambientContext,
    ...(deps.cache === undefined ? {} : { l2: deps.cache }),
  });
  await coordinator.drain();

  return rotated.ok ? rotated.value.rotatedFields : [];
}
```

## Exports, Props, and Options

The `@voloux/server/persistence` entry point exports the runtime builders, cache coordinators, encryption transforms, routing helpers, and TypeScript contracts documented below.

### Runtime Classes and Builders

| Export                      | Kind     | Primary Role                                                             | Key Constraints and Defaults                                                                                                                                                                                                                                                                              |
| --------------------------- | -------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `defineRepository`          | Function | Creates a frozen singleton `RepositoryDescriptor<TMethods>`              | Requires SQL-safe `collection` matching `/^[a-zA-Z_][a-zA-Z0-9_]*$/`; defaults `name` to `${collection}Repository` and `tenantScoped` to `true`.                                                                                                                                                          |
| `RepositoryTypedStore`      | Class    | Implements `TypedStore<TRecord>` for CRUD, aggregates, and `withNative`  | Verifies `tenantId` ownership on reads and updates; strips immutable columns (`id`, `tenantId`, `createdAt`, `schemaVersion`, `version`, `deletedAt`) on `update`; rejects updates to soft-deleted rows (`RECORD_DELETED`); requires `tenantScopeAttested: true` on `withNative`; exposes `drainCache()`. |
| `BoundedLruCache`           | Class    | In-process L1 least recently used cache with byte and item caps          | Defaults `maxItems` to `1000`, `maxBytes` to `8_388_608` (8 MiB), and `cloneOnRead` to `true`; maintains an inverted tag index for `deleteByTag` and prefix matching for `deleteByPattern`.                                                                                                               |
| `SingleflightGroup`         | Class    | Coalesces concurrent async loads per key                                 | Supports `forget(key)` to evict an in-flight slot and per-caller `AbortSignal` cancellation without aborting sibling waiters.                                                                                                                                                                             |
| `MultiTierCacheCoordinator` | Class    | Orchestrates L1, optional L2, singleflight, and background refreshes     | Defaults `ttlJitterPercent` to `10` and `l2FailureMode` to `"degrade"`; bypasses cache inside active transactions and defers writes or invalidations to `onCommit`; caches `null` hits under `negativeCacheTtlMs` without stale-while-revalidate; awaits pending refreshes in `drain()`.                  |
| `FieldEncryptionTransform`  | Class    | Encrypts fields, manages `__bidx` columns, and rotates stale ciphertexts | Fails closed if `CryptoProviderPort` is absent when encrypted or blind-indexed fields exist; prefixes ciphertexts with `vqenc:v1:`; binds AAD as `scopeKey:recordId:field` or `recordId:field`; rewrites `string`, `null`, `eq`, `neq`, and `in` filters; exposes `reEncryptStaleFields`.                 |
| `ConsistencyRouter`         | Class    | Routes reads between primary and replica nodes                           | Defaults tier to `"readYourWrites"`, `maxReplicaLagMs` to `250`, `sessionStickinessTtlMs` to `maxReplicaLagMs`, and `maxSessionEntries` to `10_000`; forces primary inside transactions or when lag is invalid or exceeded.                                                                               |
| `QueryGuardrails`           | Class    | Validates `findMany`, `sum`, and `count` query options                   | Defaults `maxPageSize` to `100` and `defaultPageSize` to `maxPageSize`; rejects filterless queries on non-tenant collections unless `allowFullScan: true`.                                                                                                                                                |

_Source: `packages/server/src/persistence/index.ts` and component source modules under `packages/server/src/persistence/`._

### Configuration Types and Options

| Type Export                                      | Key Props and Options                                                                                                                                                                                                                                                                                                                                      | Defaults and Behavioral Constraints                                                                                                                                                                                                                   |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RepositoryConfig<TRecord, TMethods>`            | `collection`, `methods`, `name`, `schema`, `tenantScoped`, `encryptedFields`, `blindIndexedFields`, `encryptionProfile`, `blindIndexProfile`, `blindIndexScopeMode`, `strictDecrypt`, `cache`, `requiredCapabilities`, `maxPageSize`, `queryGuardrails`, `schemaVersion`, `outboxMaxAttempts`, `fallbackToPrimaryOnReplicaError`, `sessionStickinessTtlMs` | `tenantScoped: true`, `schemaVersion: 1`, `outboxMaxAttempts: 8`, `fallbackToPrimaryOnReplicaError: false`, `encryptionProfile: "fieldEncryption"`, `blindIndexProfile: "blindIndex"`, `blindIndexScopeMode: "tenant-field"`, `strictDecrypt: false`. |
| `RepositoryCachePolicy`                          | `mode` (`"cache-aside" \| "read-through" \| "write-through" \| "none"`), `ttlMs`, `staleWhileRevalidateMs`, `ttlJitterPercent`, `tags`, `l1MaxItems`, `l1MaxBytes`, `cloneOnRead`, `l2FailureMode` (`"degrade" \| "fail-closed"`), `onL2Error`, `shouldCache`, `negativeCacheTtlMs`                                                                        | `shouldCache` skips `undefined` and failed `{ ok: false }` results by default; `"fail-closed"` rethrows L2 faults after invoking `onL2Error`.                                                                                                         |
| `QueryGuardrailsConfig`                          | `maxPageSize`, `defaultPageSize`, `maxFilterPredicates`, `maxInClauseSize`, `forbiddenOperators`, `allowedOrderByFields`, `maxTimeoutMs`                                                                                                                                                                                                                   | Rejects non-positive or non-integer `limit`, non-positive `timeoutMs`, disallowed `orderBy.field`, and forbidden operators with `ValidationFault`.                                                                                                    |
| `RepositoryRuntimeDeps`                          | `database`, `ambientContext`, `clock`, `ids`, `cache`, `crypto`, `instrumentor`, `maxReplicaLagMs`, `sessionStickinessTtlMs`, `fallbackToPrimaryOnReplicaError`                                                                                                                                                                                            | Supplies Layer 6 ports and ambient context dependencies required by `RepositoryDescriptor.createInstance`.                                                                                                                                            |
| `RepositoryDescriptor<TMethods>`                 | `name`, `token`, `lifecycle`, `collection`, `tenantScoped`, `requiredCapabilities`, `createInstance`                                                                                                                                                                                                                                                       | Extends `ModuleDescriptor<TMethods>` with frozen singleton metadata and capability declarations.                                                                                                                                                      |
| `TypedStore<TRecord>` and `NumericKeys<TRecord>` | `findById`, `findMany`, `sum`, `count`, `insert`, `update`, `softDelete`, `hardDelete`, `saveAggregate`, `withNative`                                                                                                                                                                                                                                      | `NumericKeys<TRecord>` restricts `sum` to numeric record fields; `saveAggregate` stages domain events into the active transaction outbox and clears them on commit.                                                                                   |

_Source: `packages/server/src/persistence/types/`._

### Security and Consistency Invariants

| Mechanism                   | Trigger Condition                           | Enforced Runtime Behavior                                                                                                                      |
| --------------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Tenant isolation            | `tenantScoped: true` (default)              | Requires ambient `tenantId`; rejects cross-tenant rows with `TENANT_ISOLATION_VIOLATION`.                                                      |
| Native escape hatch         | `store.withNative(options, fn)`             | Rejects calls unless `options.tenantScopeAttested === true` (`TENANT_SCOPE_ATTESTATION_REQUIRED`).                                             |
| Immutable column stripping  | `store.update(id, patch)`                   | Strips `id`, `tenantId`, `createdAt`, `schemaVersion`, `version`, and `deletedAt` before encryption and write.                                 |
| Blind-index query rewriting | `where` filters on encrypted fields         | Rejects unindexed encrypted filters (`ENCRYPTED_FIELD_NOT_QUERYABLE`) and range or substring operators (`gt`, `gte`, `lt`, `lte`, `contains`). |
| Clone-on-read isolation     | `BoundedLruCache` with `cloneOnRead: true`  | Deep-clones plain objects, arrays, and `Date` instances on read and write to prevent shared-reference mutation.                                |
| Detached background refresh | Stale L1 hit in `MultiTierCacheCoordinator` | Runs revalidation in a detached `ExecutionContextFrame` with no active transaction and an unbounded deadline; tracked by `drain()`.            |

_Source: `packages/server/src/persistence/runtime/`, `cache/`, and `encryption/`._

## Layout and Scoped Tests

- **`builders/`:** Contains `define_repository.ts` for constructing frozen repository descriptors and dependency-injection tokens.
- **`cache/`:** Contains `bounded_lru_cache.ts`, `singleflight_group.ts`, and `multi_tier_cache_coordinator.ts` for L1/L2 caching and stampede suppression.
- **`encryption/`:** Contains `field_encryption_transform.ts` for envelope encryption, AAD binding, blind-index rewriting, and key rotation.
- **`query/`:** Contains `consistency_router.ts` and `query_guardrails.ts` for read routing and query policy enforcement.
- **`runtime/`:** Contains `repository_typed_store.ts` implementing `TypedStore<TRecord>`.
- **`types/`:** Contains public TypeScript interfaces and utility types exported from `index.ts`.
- **`tests/`:** Contains `persistence.test.ts`, which imports compiled outputs from `packages/server/dist/`.

Build `@voloux/server` before executing the scoped test suite so `dist/` reflects current sources:

```bash
pnpm --filter @voloux/server run build
node --test packages/server/src/persistence/tests/persistence.test.ts
```
