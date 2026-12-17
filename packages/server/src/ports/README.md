# Provider-Agnostic Ports Substrate

`@voloux/server/ports` declares the hexagonal port interfaces and shared value types that decouple domain, service, and persistence layers from vendor infrastructure in `@voloux/server`. Every port returns `Result<TValue, PlatformFault>` envelopes so adapters propagate structured faults without leaking driver-specific exceptions. This module is a universal ES2024 type-only substrate with zero runtime code and zero `node:*` imports.

## Responsibilities

- **Storage and state port contracts:** Standardizes relational stores, document stores, key-value caches, object buckets, search indexes, distributed locks, and ACID transactions behind interchangeable interfaces.
- **Messaging and transport boundaries:** Abstracts topic brokers with dead-letter queues (`BrokerPort`) and multi-protocol route or stream dispatchers (`TransportPort`).
- **Security and authorization interfaces:** Decouples post-quantum envelope cryptography (`CryptoProviderPort`), resource-level authorization (`EntityAuthorizationPort`), and rotating secret leases (`SecretStorePort`).
- **Capability and query semantics:** Expresses adapter capabilities, read consistency tiers, transaction isolation levels, cursor pagination, and tenant-attested escape hatches through shared readonly types.

## Usage

```ts
import { isOk } from "@voloux/server/result-pipeline";

import type {
  KeyValueCachePort,
  PaginatedResult,
  QueryOptions,
  RelationalStorePort,
} from "@voloux/server/ports";
import type { PlatformFault, Result } from "@voloux/server/result-pipeline";

async function listActiveOrders(
  store: RelationalStorePort,
  cache: KeyValueCachePort,
  tenantId: string,
  limit = 25,
): Promise<Result<PaginatedResult<Readonly<Record<string, unknown>>>, PlatformFault>> {
  const options: QueryOptions<Readonly<Record<string, unknown>>> & { readonly tenantId: string } = {
    tenantId,
    where: { status: "active" },
    consistency: "readYourWrites",
    limit,
    orderBy: { field: "createdAt", direction: "desc" },
  };
  const page = await store.findMany("orders", options);
  if (isOk(page)) {
    await cache.set(`orders:${tenantId}:latest`, page.value.items, {
      ttlMs: 30_000,
      tags: [`tenant:${tenantId}`],
    });
  }
  return page;
}
```

## Exports, Props, and Options

`@voloux/server/ports` exports the port interfaces and supporting TypeScript types summarized below.

### Port Interfaces

| Export                    | Category  | Key Operations                                                                                                                                                                         | Capabilities and Guardrails                                                                                                  |
| :------------------------ | :-------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------- |
| `RelationalStorePort`     | Storage   | `findById`, `findMany`, `sum`, `count`, `insert`, `update`, optional `increment`, `softDelete`, `hardDelete`, outbox helpers, `withNative`, `verifySchemaChecksums`, `getReplicaLagMs` | Supports `tenantId`, `expectedVersion`, `fencingKey` / `fencingToken`, `tx`, `signal`, and mandatory `ping` / `dispose`.     |
| `DocumentStorePort`       | Storage   | `putDocument`, `getDocument`, `queryDocuments`, `deleteDocument`                                                                                                                       | Scopes operations by `collection`, optional `tenantId`, `tx`, and `signal`.                                                  |
| `KeyValueCachePort`       | Storage   | `get`, `set`, `delete`, `deleteByTag`, `deleteByPattern`, `increment`                                                                                                                  | Supports `ttlMs`, invalidation `tags`, `delta` / `windowMs` counters, and mandatory `ping` / `dispose`.                      |
| `BucketPort`              | Storage   | `putObject`, `getObject`, `deleteObject`, `listObjects`                                                                                                                                | Versioned binary object storage (`Uint8Array`) with `versionId`, `contentType`, `metadata`, `prefix`, `limit`, and `cursor`. |
| `SearchPort`              | Storage   | `indexDocument`, `search`, `removeDocument`                                                                                                                                            | Supports full-text `text` and `vector` queries scoped by `indexName`, `tenantId`, and `limit`.                               |
| `LockPort`                | Storage   | `acquire`, `getCurrentFencingToken`                                                                                                                                                    | Returns a `LockHandle` with monotonic `fencingToken` and lease expiry or `null` on contention.                               |
| `TransactionPort`         | Storage   | `begin`, `commit`, `rollback`, `savepoint`, `releaseSavepoint`, `rollbackToSavepoint`                                                                                                  | Manages `TransactionHandle` lifecycles at the requested `IsolationLevel`.                                                    |
| `BrokerPort`              | Messaging | `publish`, `subscribe`, `publishToDlq`, `getDlqMessages`, `replayDlq`, `pauseConsumption`, `resumeConsumption`                                                                         | Operates on `OutboxMessageRecord` payloads with unsubscribe handles and mandatory `ping` / `dispose`.                        |
| `CryptoProviderPort`      | Security  | `encryptEnvelope`, `decryptEnvelope`, `reEncryptIfStale`, `computeBlindIndex`, `sign`, `verify`, `rotateKey`, `selfTest`, `getProfileStatus`                                           | Uses profile names and optional `aad` (`Uint8Array`) for envelope operations and key-rotation visibility.                    |
| `EntityAuthorizationPort` | Security  | `authorize(input)`                                                                                                                                                                     | Evaluates `{ actor, tenantId, action, entityType, entityId, resource }` to a `Result<boolean, PlatformFault>`.               |
| `SecretStorePort`         | Security  | `ping`, `getSecret`, `getLease`, `onRotation`, `dispose`                                                                                                                               | Retrieves raw secrets or `{ value, expiresAtMs }` leases and registers rotation listeners with unsubscribe callbacks.        |
| `TransportPort`           | Transport | `registerRoute`, `registerStreamRoute`, `setReadiness`, `start`, `stop`, `getAddress`, optional `dispatch` / `dispatchStream`                                                          | Supports `"http"`, `"ws"`, `"sse"`, `"grpc"`, and `"event"` routes and graceful shutdown via `graceMs`.                      |

_Source: `packages/server/src/ports/index.ts`, `storage/`, `messaging/`, `security/`, and `transport/`._

### Shared Types, Options, and Capability Flags

| Export                                                | Shape or Union Values                                                                                                                                                                                                  | Role and Constraints                                                                                                                                                                                                                                                        |
| :---------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AdapterCapabilities`                                 | `Readonly<Partial<Record<CapabilityName, boolean>>>`                                                                                                                                                                   | Feature matrix advertised by Layer 6 adapters and verified at bootstrap.                                                                                                                                                                                                    |
| `CapabilityName`                                      | 15 capability literals                                                                                                                                                                                                 | `"acidTransactions"`, `"savepoints"`, `"advisoryLocks"`, `"fullTextSearch"`, `"vectorSearch"`, `"atomicIncrements"`, `"ttlNative"`, `"distributedLocks"`, `"singleflight"`, `"pqcKem"`, `"pqcSigning"`, `"slhDsaAudit"`, `"fifoQueues"`, `"outboxCdc"`, `"tls13HybridPqc"`. |
| `ConsistencyTier`                                     | `"primary" \| "readYourWrites" \| "eventual"`                                                                                                                                                                          | Read-routing consistency requirement passed in query options.                                                                                                                                                                                                               |
| `IsolationLevel`                                      | `"readCommitted" \| "repeatableRead" \| "serializable"`                                                                                                                                                                | Transaction isolation level passed to `TransactionPort.begin`.                                                                                                                                                                                                              |
| `QueryOptions<TRecord>`                               | `{ where?, consistency?, cursor?, limit?, orderBy?, includeDeleted?, allowFullScan?, tx?, signal?, timeoutMs? }`                                                                                                       | Shared query contract for relational and document stores; `allowFullScan` gates unindexed scans.                                                                                                                                                                            |
| `QueryFilter<TRecord>` / `QueryRangeOperator<TValue>` | Exact field matches or `{ eq?, neq?, gt?, gte?, lt?, lte?, in?, contains? }`                                                                                                                                           | Declarative predicate filter without raw SQL interpolation.                                                                                                                                                                                                                 |
| `PaginatedResult<TRecord>`                            | `{ items, nextCursor: string \| null, hasMore: boolean }`                                                                                                                                                              | Cursor-paginated result page returned by `RelationalStorePort.findMany`.                                                                                                                                                                                                    |
| `TransactionHandle`                                   | `{ id, isolation, depth, onCommit, onRollback, stageOutboxMessage, stageAuditRecord, getStagedOutboxMessages, getStagedAuditRecords }`                                                                                 | Carries active transaction state, lifecycle hooks, and staged outbox or audit entries.                                                                                                                                                                                      |
| `LockHandle`                                          | `{ resourceKey, ownerId, fencingToken, expiresAtMonotonicMs, renew, release }`                                                                                                                                         | Active distributed lock lease with monotonic expiration and fencing protection.                                                                                                                                                                                             |
| `NativeEscapeHatchOptions`                            | `{ vendor, operation, tenantScopeAttested: true, tenantId?, auditReason?, signal? }`                                                                                                                                   | Requires literal `tenantScopeAttested: true` to authorize vendor-native client access in `RelationalStorePort.withNative`.                                                                                                                                                  |
| `OutboxMessageRecord`                                 | `{ id, topic, kind: "event" \| "job", payload, headers, partitionKey?, priority?, deliverAfterMs?, attempts, maxAttempts, status, createdAtMs, lastError? }`                                                           | Transactional outbox and broker message envelope (`status`: `"pending" \| "dispatched" \| "dead_letter"`).                                                                                                                                                                  |
| `AuditEntryRecord`                                    | `{ id, timestamp, tenantId, actorId, action, entityType, entityId, beforeHash, afterHash, traceId, previousRecordHash?, signature?, keyId? }`                                                                          | Immutable hash-chained and optionally signed audit log entry.                                                                                                                                                                                                               |
| `AuthenticatedActor`                                  | `{ subjectId, scopes, roles, authMethod, attributes }`                                                                                                                                                                 | Verified caller principal supporting `"ml-dsa-jwt"`, `"opaque-token"`, `"mtls"`, `"api-key"`, `"oidc"`, and `"anonymous"`.                                                                                                                                                  |
| `TransportRequest` / `TransportResponse`              | Request (`protocol`, `method`, `path`, `headers`, `query`, `params`, `body`, `rawBody?`, `rawBodyBytes`, `remoteIp`, `clientCertSubject?`, `signal`) and Response (`statusCode`, `headers`, `body`, `grpcStatusCode?`) | Normalized wire request and response envelopes passed to `RouteHandler` and `StreamRouteHandler`.                                                                                                                                                                           |

_Source: `packages/server/src/ports/types/`._

## Layout and Scoped Tests

- **`storage/`:** Exports the seven storage and transaction port interfaces.
- **`messaging/`:** Exports `BrokerPort`.
- **`security/`:** Exports `CryptoProviderPort`, `EntityAuthorizationPort`, and `SecretStorePort`.
- **`transport/`:** Exports `TransportPort`.
- **`types/`:** Exports the 18 supporting capability, query, transaction, audit, actor, and transport types.
- **`tests/`:** Static contract and zero-Node purity verification suite in `ports_contracts.test.ts`.

Build the package before running the scoped test file because tests verify compiled declarations and exports under `packages/server/dist/ports/`.

```bash
pnpm --filter @voloux/server run build
node --test packages/server/src/ports/tests/ports_contracts.test.ts
```
