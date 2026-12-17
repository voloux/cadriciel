# Database, Cache, Transport, and Adapter Runtime

Layer 6 of `@voloux/server` implements the concrete database, cache, broker, bucket, search, secrets, and HTTP transport adapters exported from `@voloux/server/database-cache`. It operates inside the Node.js runtime at the infrastructure edge beneath Layer 5 repositories and Layer 3 controllers. The module provides seven deterministic in-memory adapters for testing alongside production-oriented PostgreSQL, Valkey, NATS JetStream, HTTP, Server-Sent Events (SSE), WebSocket, pooling, failover, migration drift, and telemetry-scrubbing components.

## Responsibilities

- **HTTP, SSE, and WebSocket transport serving:** Runs a Node.js HTTP or TLS 1.3 HTTPS server in `HttpTransportAdapter` with streaming body-size aborts, timeouts, concurrency ceilings, origin-checked WebSockets, and health probes.
- **In-memory reference adapters:** Supplies deterministic in-memory implementations of database, cache, broker, bucket, search, secrets, and transport ports for isolated unit tests and local execution.
- **Production vendor adapters and registry:** Exposes `PostgresAdapter`, `ValkeyAdapter`, `NatsBrokerAdapter`, and the frozen `standardAdapters` registry with strict TLS 1.3 and hybrid post-quantum policy validation.
- **Connection pooling and replica failover:** Manages bounded connection lifecycles, credential rotation, and leak detection in `ConnectionPoolManager`, paired with lag-aware circuit breaking in `ReplicaFailoverRouter`.
- **Schema integrity and telemetry hygiene:** Detects migration checksum drift in `SchemaDriftGuard` and redacts SQL literals, data source name (DSN) credentials, and bind parameters while classifying vendor driver errors in `DriverTelemetryScrubber`.

## Usage

Instantiate adapters through typed factory helpers or resolve them dynamically from `standardAdapters`, then pair them with `SchemaDriftGuard`, `DriverTelemetryScrubber`, and `ReplicaFailoverRouter` during boot and query execution.

```ts
import {
  DriverTelemetryScrubber,
  httpTransport,
  natsBrokerAdapter,
  postgresAdapter,
  SchemaDriftGuard,
  standardAdapters,
  valkeyAdapter,
} from "@voloux/server/database-cache";

const db = postgresAdapter({
  primaryUrl: "postgres://app:secret@db-primary.internal:5432/app",
  replicaUrls: ["postgres://app:secret@db-replica.internal:5432/app"],
  maxReplicaLagMs: 250,
  pool: { min: 2, max: 20, acquireTimeoutMs: 3000, leakDetectionThresholdMs: 10_000 },
  tls: { minVersion: "TLSv1.3", preferHybridPqc: true },
});

const cache = valkeyAdapter({
  nodes: ["valkey://cache.internal:6379"],
  keyPrefix: "accounts:",
  tls: { minVersion: "TLSv1.3" },
});

const broker = natsBrokerAdapter({
  servers: ["nats://broker.internal:4222"],
  subjectPrefix: "prod.events",
  tls: { minVersion: "TLSv1.3" },
});

const transport = httpTransport({
  host: "127.0.0.1",
  port: 8080,
  limits: { maxBodyBytes: 1_048_576, maxConcurrency: 256 },
  timeouts: { headersTimeoutMs: 15_000, requestTimeoutMs: 30_000, keepAliveTimeoutMs: 5000 },
  sseHeartbeatMs: 15_000,
});

const memoryDb = standardAdapters.database["memory"]?.({});
const checksum = SchemaDriftGuard.computeChecksum("CREATE TABLE accounts (id TEXT PRIMARY KEY);");
const driftResult = SchemaDriftGuard.verify({ "001_init": checksum }, { "001_init": checksum });
const scrubbedDsn = DriverTelemetryScrubber.scrubDsn(String(db.config.primaryUrl));
const targetEndpoint = db.failover.selectEndpoint(true);
```

## Exports, Props, and Options

The `@voloux/server/database-cache` entry point exports the adapter classes, factory functions, pooling and failover managers, telemetry scrubbers, migration guards, and configuration interfaces documented below.

### Transport, Vendor, and In-Memory Adapters

| Export                     | Factory             | Implemented Ports                                             | Key Defaults and Constraints                                                                                                                                                                                                                                                                                                                |
| -------------------------- | ------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `HttpTransportAdapter`     | `httpTransport`     | `TransportPort`                                               | Binds `"127.0.0.1"` by default; serves `/livez` and `/readyz`; supports HTTP, SSE (`sseHeartbeatMs`), and RFC 6455 WebSocket upgrades (`allowedWsOrigins`); enforces `maxConcurrency` (`503`) and `stop(graceMs = 25_000)`.                                                                                                                 |
| `PostgresAdapter`          | `postgresAdapter`   | `RelationalStorePort`, `DocumentStorePort`, `TransactionPort` | Extends `InMemoryDatabaseAdapter`; validates TLS 1.3 policy; embeds `ConnectionPoolManager` (default `min: 2`, `max: 20`, `acquireTimeoutMs: 3000`) and `ReplicaFailoverRouter`; compiles parameterized SQL with 63-byte identifier checks, immutable-column guards, and scrubbed query history (`maxCompiledQueryHistory` default `1000`). |
| `ValkeyAdapter`            | `valkeyAdapter`     | `KeyValueCachePort`, `LockPort`                               | Extends `InMemoryCacheAdapter`; validates TLS 1.3 policy; applies optional `keyPrefix`; provides atomic Lua lock release and renewal script builders (`buildLockReleaseScript`, `buildLockRenewScript`) plus RESP3 encoders (`encodeResp3Command`, `encodeResp3CommandBytes`).                                                              |
| `NatsBrokerAdapter`        | `natsBrokerAdapter` | `BrokerPort`                                                  | Extends `InMemoryBrokerAdapter`; validates TLS 1.3 policy and NATS subject syntax (`validateSubject` rejects wildcards on publish and enforces terminal `>` on subscribe); supports `subjectPrefix` and `drain(graceMs = 5000)`, rejecting new publishes with `BROKER_DRAINING`.                                                            |
| `InMemoryDatabaseAdapter`  | `inMemoryDatabase`  | `RelationalStorePort`, `DocumentStorePort`, `TransactionPort` | Supports transactions, savepoints, fencing watermarks, outbox staging, schema checksum verification, and simulated replica lag.                                                                                                                                                                                                             |
| `InMemoryCacheAdapter`     | `inMemoryCache`     | `KeyValueCachePort`, `LockPort`                               | Supports monotonic TTLs, tags, pattern deletion, atomic counters, and fencing-token locks; accepts an optional `ClockPort`.                                                                                                                                                                                                                 |
| `InMemoryBrokerAdapter`    | `inMemoryBroker`    | `BrokerPort`                                                  | Supports pub/sub, pause/resume buffering, dead-letter queue publishing, and bounded history (`maxPublishedHistory` default `10_000`).                                                                                                                                                                                                       |
| `InMemoryBucketAdapter`    | `inMemoryBucket`    | `BucketPort`                                                  | Stores versioned byte objects with content-type and metadata records.                                                                                                                                                                                                                                                                       |
| `InMemorySearchAdapter`    | `inMemorySearch`    | `SearchPort`                                                  | Supports tenant-scoped full-text and cosine vector search over indexed documents.                                                                                                                                                                                                                                                           |
| `InMemorySecretsAdapter`   | `inMemorySecrets`   | `SecretStorePort`                                             | Stores expiring secrets (default TTL `3_600_000` ms) with isolated rotation listeners; accepts optional initial secrets and `ClockPort`.                                                                                                                                                                                                    |
| `InMemoryTransportAdapter` | `inMemoryTransport` | `TransportPort`                                               | Dispatches HTTP, SSE, and WebSocket routes in-process without opening network sockets.                                                                                                                                                                                                                                                      |

_Source: `packages/server/src/database-cache/adapters/` and `packages/server/src/database-cache/factories/`._

### HTTP Transport Limits, Timeouts, TLS, and Streaming Guards

| Guard Category           | Option Name                                                  | Default Value                       | Runtime Behavior                                                                                                                                            |
| ------------------------ | ------------------------------------------------------------ | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TLS enforcement          | `tls.minVersion`, `tls.certPem`, `tls.keyPem`                | Plaintext if `tls` omitted          | Validates TLS 1.3 and hybrid post-quantum policy in the constructor; `start()` fails closed without plaintext fallback if `certPem` or `keyPem` is missing. |
| Request timeouts         | `headersTimeoutMs`, `requestTimeoutMs`, `keepAliveTimeoutMs` | `15_000` ms, `30_000` ms, `5000` ms | Applied directly to the Node.js HTTP or HTTPS server (top-level keys override `timeouts.*`).                                                                |
| Body and header ceilings | `limits.maxBodyBytes`, `limits.maxHeaderBytes`               | `1_048_576` bytes, `32_768` bytes   | Rejects oversized `Content-Length` or streaming bodies immediately with HTTP `413` (`PAYLOAD_TOO_LARGE`, `Connection: close`) and calls `req.destroy()`.    |
| WebSocket framing        | `maxWebSocketPayloadBytes`, `allowedWsOrigins`               | `1_048_576` bytes, unrestricted     | Closes sockets with status `1009` on frame overflow, `1001` during `stop()`, and `403` when `Origin` is outside `allowedWsOrigins`.                         |
| Response compression     | Negotiated via `Accept-Encoding` (`br`, `gzip`)              | Enabled at `>= 512` bytes           | Appends `Vary: Accept-Encoding`; skips compression under 512 bytes or when `Authorization` or `Cookie` headers are present.                                 |

_Source: `packages/server/src/database-cache/adapters/http_transport_adapter.ts`._

### Pooling, Failover, Guard, Scrubber, and Registry Exports

| Export                               | Kind                         | Key Options and Methods                                                                                                                                      | Defaults and Constraints                                                                                                                                                                                                                                                                                                     |
| ------------------------------------ | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ConnectionPoolManager<TConnection>` | Class                        | `prewarm()`, `acquire({ signal })`, `release()`, `destroy()`, `detectLeaks()`, `rotateCredentials()`, `runHealthProbe()`, `getMetrics()`, `dispose(graceMs)` | Defaults `acquireTimeoutMs: 3000`, `idleTimeoutMs: 30_000`, `maxLifetimeMs: 300_000`, `healthProbeIntervalMs: 15_000`, and `dispose` grace `5000` ms; validates `0 <= min <= max` and `max >= 1`; destroys stale idle connections on credential rotation and fires `onLeakDetected` when `leakDetectionThresholdMs` elapses. |
| `ReplicaFailoverRouter`              | Class                        | `selectEndpoint(preferReplica)`, `reportReplicaLag()`, `reportReplicaError()`, `reportReplicaSuccess()`, `markReplicaRecovered()`, `getMaxObservedLagMs()`   | Defaults `maxReplicaLagMs: 250`, `errorThreshold: 3`, and `cooldownMs: 30_000`; round-robins across healthy low-lag replicas, trips unhealthy replicas into cooldown, probes half-open replicas after cooldown, and falls back to `primaryUrl` when no candidate qualifies.                                                  |
| `SchemaDriftGuard`                   | Class                        | `computeChecksum(ddl)`, `toChecksumMap(entries)`, `verify(expected, actual, { allowExtraMigrations })`                                                       | Normalizes carriage-return and newline endings before SHA-256 hashing data definition language (DDL) statements; throws on duplicate manifest versions; returns `SCHEMA_DRIFT_DETECTED` listing `missing`, `modified`, and `unexpected` versions.                                                                            |
| `DriverTelemetryScrubber`            | Class                        | `scrubSql(sql)`, `scrubDsn(dsn)`, `scrubBindParams(params)`, `classifyVendorError(error)`                                                                    | Redacts SQL comments, single-quoted, dollar-quoted, hex, and five-or-more-digit numeric literals; redacts DSN passwords, sensitive query parameters, and fragments; unwraps up to 10 `cause` links to map Node.js, PostgreSQL, MySQL, Valkey, and NATS errors into `PlatformFault` classes.                                  |
| `standardAdapters`                   | Constant (`AdapterRegistry`) | `database` (`postgres`, `memory`), `cache` (`valkey`, `memory`), `broker` (`nats`, `memory`), `crypto` (`kms-pqc`, `memory`), `transport` (`http`, `memory`) | Frozen registry that validates raw configuration records, enforces `minVersion: "TLSv1.3"` when TLS is declared, and instantiates matching adapters.                                                                                                                                                                         |

_Source: `packages/server/src/database-cache/pooling/`, `migrations/`, `telemetry/`, and `factories/standard_adapters.ts`._

### Configuration and Metric Types

| Type Export                                    | Purpose                                         | Key Fields                                                                                                                                                                                                                                 |
| ---------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `HttpTransportConfig`                          | Configures `HttpTransportAdapter`               | `port`, `host`, `http2`, `tls`, `limits`, `timeouts`, `headersTimeoutMs`, `requestTimeoutMs`, `keepAliveTimeoutMs`, `maxRequestsPerSocket`, `maxWebSocketPayloadBytes`, `allowedWsOrigins`, `sseHeartbeatMs`.                              |
| `PostgresAdapterConfig`                        | Configures `PostgresAdapter`                    | `primaryUrl`, `replicaUrls`, `maxReplicaLagMs`, `pool`, `tls`, `migrations`, `slowQueryThresholdMs`, `authMode`, `clock`, `maxCompiledQueryHistory`, `queryExecutor`.                                                                      |
| `ValkeyAdapterConfig`                          | Configures `ValkeyAdapter`                      | `nodes`, `tls`, `singleflight`, `ttlJitterPercent`, `keyPrefix`, `clock`, `commandExecutor`.                                                                                                                                               |
| `NatsBrokerConfig`                             | Configures `NatsBrokerAdapter`                  | `servers`, `subjectPrefix`, `outboxRelay`, `tls`.                                                                                                                                                                                          |
| `PoolConfig` and `PoolMetrics`                 | Configures and observes `ConnectionPoolManager` | `PoolConfig`: `min`, `max`, `acquireTimeoutMs`, `idleTimeoutMs`, `maxLifetimeMs`, `healthProbeIntervalMs`, `leakDetectionThresholdMs`. `PoolMetrics`: `total`, `active`, `idle`, `waitQueueDepth`, `totalAcquired`, `credentialRotations`. |
| `MigrationManifestEntry` and `AdapterRegistry` | Declares migrations and adapter maps            | `MigrationManifestEntry`: `version`, `name`, `checksum`. `AdapterRegistry`: `database`, `cache`, `broker`, `crypto`, `transport` factory maps.                                                                                             |

_Source: `packages/server/src/database-cache/types/`._

## Layout and Scoped Tests

- **`adapters/`:** Contains `HttpTransportAdapter`, `PostgresAdapter`, `ValkeyAdapter`, `NatsBrokerAdapter`, and the seven `InMemory*` adapter classes.
- **`factories/`:** Contains thin factory helpers for each adapter plus the frozen `standardAdapters` registry.
- **`migrations/`:** Contains `schema_drift_guard.ts` for SHA-256 DDL checksums and boot-time drift verification.
- **`pooling/`:** Contains `connection_pool_manager.ts` and `replica_failover_router.ts` for connection lifecycle and read-replica failover.
- **`telemetry/`:** Contains `driver_telemetry_scrubber.ts` for SQL/DSN redaction and vendor fault classification.
- **`types/`:** Contains public configuration, metrics, manifest, and registry interfaces exported from `index.ts`.
- **`tests/`:** Contains `database_cache.test.ts`, which imports compiled outputs from `packages/server/dist/`.

Build `@voloux/server` before executing the scoped test suite so `dist/` reflects current sources:

```bash
pnpm --filter @voloux/server run build
node --test packages/server/src/database-cache/tests/database_cache.test.ts
```
