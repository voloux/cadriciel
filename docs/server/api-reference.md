[Voloux Documentation Hub](../README.md) / [Server Platform](./README.md) / API Reference

# Voloux Server API Reference

This reference documents every public builder, runtime class, option interface, and return contract across the `@voloux/server` cross-layer substrate and six architectural layers. Every signature reflects the canonical TypeScript sources in `packages/server/src/`.

| Field              | Value                                          |
| ------------------ | ---------------------------------------------- |
| Package Version    | `0.1.0`                                        |
| Scope              | Cross-layer substrates and Layers 1–6          |
| Runtime Target     | Node.js `>=24.7.0` (OpenSSL 3.5+) / ES2024     |
| Normative Standard | RFC 2119 (`MUST`, `MUST NOT`, `SHOULD`, `MAY`) |

_Source: `packages/server/package.json`._

## 1. Schema Engine (`@voloux/server/schema-engine`)

The schema engine provides a single source of truth for static TypeScript types, compiled runtime validation, unknown-field stripping, security annotations, wire documentation, and contract diffing. All exports in `@voloux/server/schema-engine` are universal ES2024 with zero `node:*` imports.

### Schema Constructors and Modifiers

Build object, primitive, collection, and union schemas through the frozen `schema` namespace. Extract static TypeScript types with `Infer<typeof mySchema>`.

| Constructor                 | Inferred Type                      | Specialized Chaining Methods                                                         |
| :-------------------------- | :--------------------------------- | :----------------------------------------------------------------------------------- |
| `schema.string()`           | `string`                           | `.min(len)`, `.max(len)`, `.email()`, `.uuid()`, `.isoDateTime()`, `.pattern(regex)` |
| `schema.uuid()`             | `string`                           | Shorthand for `schema.string().uuid()`                                               |
| `schema.isoDateTime()`      | `string`                           | Shorthand for `schema.string().isoDateTime()`                                        |
| `schema.number()`           | `number`                           | `.min(val)`, `.max(val)`, `.int()`                                                   |
| `schema.int()`              | `number`                           | Shorthand for `schema.number().int()`                                                |
| `schema.boolean()`          | `boolean`                          | Universal modifiers only                                                             |
| `schema.literal(value)`     | `TValue`                           | Exact primitive literal match (`string`, `number`, or `boolean`)                     |
| `schema.enum(values)`       | `TValues[number]`                  | Constrains strings to a `const` readonly tuple                                       |
| `schema.object(shape)`      | `InferObjectShape<TShape>`         | `.passthrough(auditJustification)`, `.strict()`                                      |
| `schema.named(name, shape)` | `InferObjectShape<TShape>`         | Preserves `name` as an exported interface in generated RPC clients and OpenAPI       |
| `schema.array(element)`     | `readonly TElement[]`              | `.min(len)`, `.max(len)`                                                             |
| `schema.record(value)`      | `Readonly<Record<string, TValue>>` | Validates every value in a plain object map                                          |
| `schema.union(variants)`    | Union of variant outputs           | Matches the first passing branch in order                                            |

_Source: `packages/server/src/schema-engine/builders/schema.ts` and `packages/server/src/schema-engine/types/*.ts`._

Every `SchemaNode` supports universal lifecycle and security modifiers. Downstream observability, persistence, and client compiler subsystems inspect these metadata tags automatically.

- **Optionality and defaults:** `.optional()`, `.nullable()`, and `.default(value)`.
- **Security tags:** `.pii()` (replaces values with `[REDACTED:PII]` in telemetry), `.secret()` (replaces values with `[REDACTED:SECRET]`), `.encrypted()` (enables Layer 5 envelope encryption), and `.blindIndexed()` (generates keyed HMAC lookup tokens for exact-match queries).
- **Lifecycle tags:** `.immutable()`, `.deprecated(sunsetDate)`, and `.describe(description)`.
- **Validation execution:** Call `.parse(value, path?)` for one-off validation or `.compile()` once at startup to obtain a reusable `CompiledValidator<TOutput>`. Object validators strip undeclared keys by default unless callers attach `.passthrough("audited reason")`.

```ts
import { schema } from "@voloux/server/schema-engine";

import type { Infer } from "@voloux/server/schema-engine";

export const CustomerSchema = schema.named("CustomerDto", {
  customerId: schema.uuid(),
  email: schema.string().email().pii().blindIndexed(),
  taxId: schema.string().min(8).secret().encrypted(),
  tier: schema.enum(["starter", "growth", "enterprise"]).default("starter"),
  notes: schema.string().max(500).optional(),
});

export type CustomerDto = Infer<typeof CustomerSchema>;

const validateCustomer = CustomerSchema.compile();
const parsed = validateCustomer({
  customerId: "01947100-0000-7000-8000-000000000001",
  email: "ops@acme.test",
  taxId: "US-99-1234567",
  extraAdminFlag: true,
});
```

### Artifact Generators and Contract Evolution Diffs

Emit standards-compliant specifications and detect breaking contract changes from the same schema definitions without duplicate authoring.

| Utility                | Method Signature                                                   | Output                                                          |
| :--------------------- | :----------------------------------------------------------------- | :-------------------------------------------------------------- |
| `JsonSchemaGenerator`  | `fromNode(node)`, `fromIr(ir)`, `generateDocument(title, node)`    | JSON Schema Draft 2020-12 object                                |
| `OpenApiGenerator`     | `generate({ title, version, contracts })`                          | OpenAPI 3.1.0 document                                          |
| `AsyncApiGenerator`    | `generate({ title, version, contracts })`                          | AsyncAPI 3.0.0 manifest for event, SSE, and WebSocket contracts |
| `ProtobufGenerator`    | `generate({ packageName, serviceName, contracts })`                | Protobuf `proto3` service and message source string             |
| `ContractDiffAnalyzer` | `diffSchemas(prev, next, direction?)`, `diffContracts(prev, next)` | `SchemaDiffReport` with `breaking` boolean and `issues[]`       |

_Source: `packages/server/src/schema-engine/generators/*.ts` and `packages/server/src/schema-engine/diff/contract_diff_analyzer.ts`._

## 2. Typed Result Pipeline (`@voloux/server/result-pipeline`)

Expected operational and domain failures propagate through the discriminated `Result<T, E>` union (`Ok<T> | Err<E>`) rather than thrown exceptions. This module is universal ES2024.

### Result Builders and Type Guards

Construct and narrow `Result` values with zero runtime allocation overhead beyond the plain two-field object.

- **`ok(value)`:** Returns `{ ok: true, value }` preserving literal inference.
- **`err(error)`:** Returns `{ ok: false, error }` preserving string literal unions.
- **`isOk(result)` and `isErr(result)`:** Type predicates narrowing `Result<T, E>` cleanly inside array filters or callbacks.
- **`isPlatformFault(value)`:** Type predicate distinguishing structured `PlatformFault` objects from string domain error codes.

### Canonical Fault Classes and Protocol Mapping

Every platform error classifies into one of five canonical fault classes carrying `code`, `faultClass`, `message`, `retryable`, optional `retryAfterMs`, optional `correlationId`, and optional `fieldErrors`.

| Builder                                        | Fault Class                    | Default HTTP Status              | gRPC Code                                | Retryable Default |
| :--------------------------------------------- | :----------------------------- | :------------------------------- | :--------------------------------------- | :---------------- |
| `validationFault(fieldErrors, message?)`       | `ValidationFault`              | `400`                            | `INVALID_ARGUMENT`                       | `false`           |
| `authorizationFault(code, message)`            | `AuthorizationFault`           | `401` or `403`                   | `UNAUTHENTICATED` or `PERMISSION_DENIED` | `false`           |
| `domainConflict(code, message, details?)`      | `DomainConflict`               | `409` or `422`                   | `FAILED_PRECONDITION`                    | `false`           |
| `transientFault(code, message, retryAfterMs?)` | `TransientInfrastructureFault` | `503` (or `429` for rate limits) | `UNAVAILABLE`                            | `true`            |
| `internalFault(correlationId?)`                | `InternalFault`                | `500`                            | `INTERNAL`                               | `false`           |

_Source: `packages/server/src/result-pipeline/builders/*.ts` and `packages/server/src/controller/protocol/protocol_error_mapper.ts`._

Wrap untrusted third-party driver or callback boundaries with `BoundaryContainmentRunner.run(options, fn)`. The runner catches any unexpected exception, scrubs it through `options.redactMessage`, reports it to `options.onUnhandledException`, and returns a sanitized `InternalFault`.

```ts
import { BoundaryContainmentRunner, ok, SchemaRedactor } from "@voloux/server";

const outcome = await BoundaryContainmentRunner.run<string, never>(
  {
    layer: "service",
    operation: "chargePartner",
    correlationId: "corr-42",
    redactMessage: SchemaRedactor.redactFreeformString,
  },
  async () => ok("charged"),
);
```

## 3. Domain Modeling Primitives (`@voloux/server/domain`)

Domain primitives keep business invariants pure, synchronous, and completely isolated from external input, output, transport headers, and vendor SDKs. All exports in `@voloux/server/domain` are universal ES2024.

### Base Classes and Branded Identifiers

Use `ValueObject`, `Entity`, and `AggregateRoot` with private constructors and static `create` factory methods returning `Result`.

| Primitive                            | Equality Semantics                              | Key Protected and Public Members                                                                                       |
| :----------------------------------- | :---------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------- |
| `ValueObject<TProps>`                | Deep structural equality (`equals(other)`)      | `protected props`, `toProps()` (deeply frozen)                                                                         |
| `Entity<TId, TProps>`                | Identity equality (`this.id === other.id`)      | `readonly id`, `protected props`, `equals(other)`                                                                      |
| `AggregateRoot<TId, TProps, TEvent>` | Identity equality plus version and event buffer | `version`, `protected incrementVersion()`, `protected recordEvent(e)`, `peekEvents()`, `pullEvents()`, `clearEvents()` |
| `createBrandedId(tag, value)`        | Nominal TypeScript `EntityId<TTag>` token       | Prevents mixing `AccountId` and `PayoutId` at compile time                                                             |

_Source: `packages/server/src/domain/primitives/*.ts` and `packages/server/src/domain/types/*.ts`._

### Deterministic Time and Identity Ports

Domain and Layer 4 code receives `ClockPort` (`nowMs()`, `nowIso()`, `monotonicMs()`) and `IdGeneratorPort` (`nextId()`) from the runtime instead of calling global `Date.now()` or `Math.random()`.

- **Production implementations:** `SystemClock` (backed by `performance.now()` monotonic timers) and `UuidV7IdGenerator` (time-sortable UUIDv7 strings).
- **Test implementations:** `DeterministicClock(initialMs?)` (supports `.advanceBy(deltaMs)` and `.setNowMs(epochMs)`) and `DeterministicIdGenerator(prefixHex?)` (supports `.reset()`).

## 4. Ambient Context, DI, and Observability

Three cross-cutting Node.js subsystems propagate request state, validate the dependency graph, and emit schema-redacted telemetry automatically.

### Ambient Execution Context (`@voloux/server/execution-context`)

`AmbientContextStore` wraps `node:async_hooks` `AsyncLocalStorage` to carry immutable per-request metadata across every asynchronous hop.

| Method                                | Signature                                              | Behavior                                                               |
| :------------------------------------ | :----------------------------------------------------- | :--------------------------------------------------------------------- |
| `run`                                 | `run(frame, fn)`                                       | Executes `fn` inside the bound `ExecutionContextFrame`                 |
| `getCurrent`                          | `getCurrent()`                                         | Returns active `ExecutionContextFrame` or `undefined`                  |
| `requireTenantId`                     | `requireTenantId()`                                    | Returns `Ok<string>` or `AuthorizationFault("MISSING_TENANT_CONTEXT")` |
| `recordWrite`                         | `recordWrite(scopeKey, monotonicMs)`                   | Records a write timestamp for `readYourWrites` replica routing         |
| `setFencingToken` / `getFencingToken` | `setFencingToken(key, token)` / `getFencingToken(key)` | Attaches monotonic lock fencing tokens to downstream writes            |

_Source: `packages/server/src/execution-context/runtime/ambient_context_store.ts` and `packages/server/src/execution-context/types/execution_context_frame.ts`._

Use `TraceContextPropagator.parseInbound(headers, defaultTimeoutMs)` and `TraceContextPropagator.serialize(frame)` to parse and emit W3C `traceparent`, `tracestate`, `x-correlation-id`, `x-tenant-id`, `x-deadline-ms`, and `grpc-timeout` headers.

### Dependency Injection Container (`@voloux/server/di`)

`DiContainer` resolves typed `InjectionToken<T>` bindings across three lifecycles: `"singleton"`, `"requestScoped"`, and `"transient"`.

- **Boot-time graph validation:** Call `container.validateGraph()` to reject missing dependencies, circular graphs, and captive scopes (a `singleton` injecting a `requestScoped` binding).
- **Immutability and disposal:** Call `container.freeze()` before serving traffic, and `await container.dispose()` on shutdown to invoke `dispose()` hooks in strict reverse topological order.
- **Test overrides:** Call `container.override(token, fakeInstance)` before freezing to substitute any port without mocking modules.

### Observability, Redaction, and Audit Ledger (`@voloux/server/observability`)

Telemetry operates automatically at layer boundaries through `BoundaryInstrumentor`, `SchemaRedactor`, `AuditLedger`, and `OtlpTelemetryAdapter`.

- **`BoundaryInstrumentor.traceResult(options, fn)`:** Opens a child trace span, records duration histograms and error counters, and strips unbounded metric labels listed in `UNBOUNDED_METRIC_LABELS` (`userId`, `accountId`, `email`, `requestId`, `correlationId`, `traceId`).
- **`SchemaRedactor.redactBySchema(value, schemaNode)` and `redactFreeformString(input)`:** Masks `.pii()` fields with `[REDACTED:PII]`, masks `.secret()` fields with `[REDACTED:SECRET]`, and scrubs bearer tokens, private key headers, IBANs, and card numbers from raw error strings.
- **`AuditLedger`:** Appends tamper-evident records with `beforeHash`, `afterHash`, `previousHash`, and `entryHash`. When constructed with a `crypto` provider and `signProfile: "auditSigning"`, every record signs its hash with `SLH-DSA-SHA2-128s` and validates end-to-end via `await auditLedger.verifyChain()`.
- **`otlpTelemetry({ endpoint, sampleRate?, maxBatchSize? })`:** Creates an `OtlpTelemetryAdapter` for production OTLP collectors; use `InMemoryTelemetryAdapter` for deterministic tests.

## 5. Layer 1: API Contract (`@voloux/server/api-contract`)

Layer 1 defines every HTTP, WebSocket, Server-Sent Events, gRPC, and event endpoint in a single transport-agnostic declaration. All exports are universal ES2024.

### `defineContract` and `ContractDef` Options

Pass a `ContractDef` to `defineContract(...)`. The `const TErrors` and `const TProtocol` generic parameters preserve exact error literals and streaming protocol types for Layer 2 controllers and generated RPC clients.

| Option             | Type                                                                                                                    | Default or Behavior                                                                      |
| :----------------- | :---------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------- |
| `protocol`         | `"http" \| "ws" \| "sse" \| "grpc" \| "event"`                                                                          | Required transport protocol                                                              |
| `method`           | `"GET" \| "POST" \| "PUT" \| "PATCH" \| "DELETE"`                                                                       | Required for `"http"` contracts                                                          |
| `path`             | `string`                                                                                                                | Route template (supports `:param` segments such as `/v1/users/:userId`)                  |
| `version`          | `string`                                                                                                                | Optional explicit version; otherwise inferred from `/vN/` prefix                         |
| `auth`             | `{ required: true, scopes?, roles?, tokenSuite?, methods? }` or `{ required: false, public: true, auditJustification }` | Fails closed unless authentication or an audited public exemption is declared            |
| `rateLimit`        | `{ maxRequests, windowMs, keyBy: "tenant" \| "actor" \| "ip" \| "composite" }`                                          | Enforced at Layer 2 before handler execution                                             |
| `limits`           | `{ maxBodyBytes?, maxHeaderBytes?, maxConcurrency?, allowedMimeTypes? }`                                                | Defaults: `1_048_576` body bytes, `32_768` header bytes                                  |
| `timeoutMs`        | `number`                                                                                                                | Default `30_000`; bounded by stricter client deadline headers                            |
| `idempotency`      | `{ required, ttlMs?, waitForInFlightMs? }`                                                                              | Requires `Idempotency-Key`, hashes canonical input, and replays matching retries         |
| `deprecation`      | `{ deprecatedAtIso?, sunsetAtIso, successorPath? }`                                                                     | Injects RFC 8594 `Deprecation`, `Sunset`, and `Link` headers; returns `410` after sunset |
| `compression`      | `{ enabled, containsDynamicSecrets? }`                                                                                  | Disables compression automatically when authenticated responses contain dynamic secrets  |
| `input` / `output` | `AnySchemaNode`                                                                                                         | Enforced with unknown-field stripping at ingress and egress                              |
| `errors`           | `readonly string[]`                                                                                                     | Exhaustive compile-time domain error union                                               |

_Source: `packages/server/src/api-contract/types/contract_def.ts` and `packages/server/src/api-contract/types/*.ts`._

### Service Catalogs, Versioning, and Wire Framing

Group related contracts into a callable catalog with `defineServiceCatalog(name, { version, operations })` to feed `RpcClientCompiler` or `createRpcClient`. Use `ContractVersionRouter` for path, header, and media-type version checks, `WireFramer` for JSON/CBOR content negotiation and BREACH-safe compression decisions, and `CborCodec.encode`/`decode` for compact binary payloads.

## 6. Layer 2: Controller (`@voloux/server/controller`)

Layer 2 binds Layer 1 contracts to Layer 3 services while executing ingress guards, authentication, authorization, rate limiting, idempotency, context setup, and egress protocol mapping automatically.

### `defineController` and `definePassthroughController`

Use `definePassthroughController` when a contract maps directly to one service method, or `defineController` when composing multiple services, adding attribute-based authorization, or streaming frames.

```ts
import { defineController, definePassthroughController } from "@voloux/server/controller";

// Zero-boilerplate binding when contract input/output/errors match a Service method
export const getOrderController = definePassthroughController({
  contract: getOrderContract,
  service: orderService,
  method: "getOrder",
});

// Custom controller with attribute-based authorization
export const cancelOrderController = defineController({
  contract: cancelOrderContract,
  inject: { orders: orderService },
  authorize: ({ actor, tenantId }) =>
    actor !== null && tenantId !== null && actor.roles.includes("billing-admin"),
  handle: async ({ input, deps }) => deps.orders.cancelOrder(input),
});
```

Every `ControllerContext` passed to `handle` or `stream` carries four frozen fields: `input` (validated and stripped), `deps` (typed resolved Layer 3 services), `context` (active `ExecutionContextFrame`), and `request` (normalized `TransportRequest`). If a handler returns an error string absent from `contract.errors`, TypeScript rejects compilation immediately.

### Security Pipeline Components

`ControllerExecutionPipeline` runs eight ordered stages automatically, and exposes its security primitives for direct use or custom testing:

- **`AuthVerifier`:** Verifies RFC 9964 `ML-DSA` tokens, cache-backed opaque tokens, API keys (`AuthVerificationOptions.apiKeys`), mTLS subjects (`mtlsResolver`), and OIDC tokens (`oidcVerifier`).
- **`AuthzEvaluator`:** Evaluates required `scopes`, `roles`, and custom `authorize` predicates, returning `AuthorizationFault` (`403`) on denial.
- **`RateLimiter`:** Enforces sliding-window quotas per tenant, actor, IP, or composite key and generates strict `HSTS`, `X-Content-Type-Options`, `CSP`, and CORS headers.
- **`IdempotencyCoordinator`:** Computes a canonical SHA-256 digest of validated input, returns `409 Conflict` (`IDEMPOTENCY_PAYLOAD_MISMATCH`) on divergent payloads, and coordinates in-flight retries safely.
- **`ProtocolErrorMapper.toResponse(...)`:** Translates domain error codes and `PlatformFault` objects into RFC 9457 `application/problem+json` HTTP responses, canonical gRPC status metadata, or structured WebSocket error frames.

## 7. Layer 3: Service (`@voloux/server/service`)

Layer 3 orchestrates business use cases, converts wire DTOs to Domain Models through mappers, manages transactional boundaries, publishes atomic outbox events, and protects external calls with resilience policies.

### `defineService` and `defineAclMapper`

Declare a service with `defineService({ name, inject, requiredCapabilities?, methods })`. The `methods` factory receives `ServiceContext` containing eight platform primitives:

| Context Property | Type                            | Responsibility                                                                                  |
| :--------------- | :------------------------------ | :---------------------------------------------------------------------------------------------- |
| `deps`           | `ResolveDeps<TDeps>`            | Injected Layer 4 internal services, settings, or peer ports                                     |
| `tx`             | `UnitOfWorkRunner`              | Ambient database transactions (`tx.run(fn, { isolation?, propagation? })`)                      |
| `events`         | `TransactionalOutboxService`    | Atomic outbox event staging (`events.publish(topic, payload, options?)`)                        |
| `queues`         | `TransactionalOutboxService`    | Atomic delayed and priority job enqueuing (`queues.enqueue(job, payload, options?)`)            |
| `saga`           | `SagaCoordinator`               | Durable multi-boundary workflows with reverse compensation (`saga.execute(name, state, steps)`) |
| `resilience`     | `ResiliencePipeline`            | Timeouts, idempotent retries, circuit breakers, bulkheads, and hedged reads                     |
| `clock` / `ids`  | `ClockPort` / `IdGeneratorPort` | Deterministic time and UUIDv7 generation                                                        |

_Source: `packages/server/src/service/types/service_context.ts`._

Use `defineAclMapper({ toDomain, toDto })` to isolate wire DTO shapes from internal domain models cleanly. Returning `Err` or throwing inside `tx.run(...)` rolls back the transaction and discards staged outbox events and deferred cache invalidations automatically. Nested `tx.run(...)` calls reuse the active transaction via SQL savepoints unless callers pass `{ propagation: "requiresNew" }`.

### Outbox Relay, Inbox Deduplication, and Resilience Primitives

- **`OutboxRelayWorker`:** Polls pending outbox messages, publishes them to `BrokerPort`, retries with exponential backoff, and routes poison pills exceeding `maxAttempts` to the dead-letter queue.
- **`InboxDeduplicator`:** Deduplicates inbound broker message IDs via `processOnce(eventId, handler)` for effectively once event consumption.
- **`ResiliencePipeline`, `CircuitBreaker`, and `BulkheadLimiter`:** Configure named breakers (`configureCircuitBreaker`) and per-tenant concurrency limits (`configureBulkhead`). Execute outbound calls through `resilience.execute(policy, (signal) => ...)`.

## 8. Layer 4: InternalService (`@voloux/server/internal-service`)

Layer 4 encapsulates caller-agnostic domain logic operating strictly on Domain Models, primitive IDs, and Layer 5 repository descriptors. Internal services execute identically from HTTP controllers, event consumers, WebSockets, or cron jobs.

### `defineInternalService` and Concurrency Controls

Declare an internal service with `defineInternalService({ name, inject, auditMethods?, methods })`. Every method listed in `auditMethods` records structured audit entries automatically when returning `Ok`.

| Context Property | Type                            | Responsibility                                                                                |
| :--------------- | :------------------------------ | :-------------------------------------------------------------------------------------------- |
| `deps`           | `ResolveDeps<TDeps>`            | Injected Layer 5 repositories or acyclic peer internal services                               |
| `locks`          | `DistributedLockManager`        | Distributed mutual exclusion with automatic lease renewal and monotonic `fencingToken`        |
| `authz`          | `EntityAuthorizationPort`       | Fine-grained relationship and ownership authorization checks (`can(actor, action, resource)`) |
| `audit`          | `AuditLedger`                   | Direct access to structured audit recording and verification                                  |
| `clock` / `ids`  | `ClockPort` / `IdGeneratorPort` | Deterministic time and identity injection                                                     |

_Source: `packages/server/src/internal-service/types/internal_service_context.ts`._

Use `locks.withLock(resourceKey, { ttlMs?, renewIntervalMs?, acquireTimeoutMs?, retryDelayMs? }, async (lock) => ...)` to guard critical sections. While the callback executes, the runtime binds `lock.fencingToken` into the active `AmbientContextStore` so Layer 5 writes reject stale updates from paused workers automatically.

## 9. Layer 5: Persistence (`@voloux/server/persistence`)

Layer 5 abstracts storage and multi-tier caching behind domain repositories while enforcing tenant isolation, soft-delete defaults, envelope encryption, blind indexes, read-after-write consistency routing, and query ceilings.

### `defineRepository` and `TypedStore<TRecord>`

Pass a plain record `type` or `interface` as `TRecord` to `defineRepository<TRecord, TMethods>({ ... })`. TypeScript constrains `encryptedFields`, `blindIndexedFields`, `where` filters, and `store.sum(...)` to exact keys of `TRecord`.

| `TypedStore<TRecord>` Method                 | Key Parameters and Guarantees                                                                                                       |
| :------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------- |
| `findById(id, options?)`                     | Enforces `tenantId`, checks L1/L2 cache with singleflight, decrypts fields, respects `consistency` and `includeDeleted`             |
| `findMany(options?)`                         | Enforces `maxPageSize` ceiling (default `100`), rejects unbounded scans when unscoped, rewrites blind-indexed `where` predicates    |
| `sum(field, options?)`                       | Compile-time restricted to `NumericKeys<TRecord> & string` (rejects non-numeric fields)                                             |
| `count(options?)`                            | Counts matching tenant-scoped non-deleted records                                                                                   |
| `insert(record, options?)`                   | Populates `id`, `tenantId`, `createdAt`, `updatedAt`, `version`, `schemaVersion`, `deletedAt`, encrypts fields, checks `fencingKey` |
| `update(id, patch, options?)`                | Supports optimistic concurrency (`expectedVersion` -> `CONCURRENCY_CONFLICT`), fencing tokens, and post-commit cache invalidation   |
| `softDelete(id, options?)`                   | Sets `deletedAt` timestamp and invalidates cached entries after commit                                                              |
| `hardDelete(id, options?)`                   | Permanently removes record inside tenant scope and invalidates cache                                                                |
| `saveAggregate(aggregate, record, options?)` | Saves record, stages buffered `AggregateRoot` domain events in the active transaction outbox, and clears events only on commit      |
| `withNative(options, fn)`                    | Governed native driver callback requiring `vendor`, `operation`, and `tenantScopeAttested: true` with active span and deadline      |

_Source: `packages/server/src/persistence/types/typed_store.ts` and `packages/server/src/persistence/types/repository_config.ts`._

### Multi-Tier Caching, Consistency, and Query Guardrails

Configure `cache` on `defineRepository` with `{ mode: "cache-aside" | "read-through" | "write-through" | "none", ttlMs, staleWhileRevalidateMs?, ttlJitterPercent?, tags?, l1MaxItems?, l1MaxBytes? }`. `MultiTierCacheCoordinator` combines a bounded in-process `BoundedLruCache` (L1), a distributed `KeyValueCachePort` (L2), `SingleflightGroup` stampede collapse, randomized TTL jitter (default 10%), and transaction-deferred post-commit invalidation.

`ConsistencyRouter` routes `"primary"`, `"readYourWrites"`, and `"eventual"` reads dynamically. When a tenant writes to a collection, subsequent `"readYourWrites"` reads route to the primary node until replica lag clears or `maxReplicaLagMs` is satisfied.

## 10. Layer 6: Database, Cache, Broker, and Transport Adapters (`@voloux/server/database-cache`)

Layer 6 implements the universal storage, cache, lock, broker, and transport ports using concrete drivers. Import Layer 6 factories only at the application composition root.

### Production and In-Memory Adapter Factories

| Factory                                                                                                                                         | Port Implemented                        | Key Capabilities and Configuration                                                                                                                 |
| :---------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------- |
| `httpTransport(config)`                                                                                                                         | `TransportPort`                         | HTTP/1.1, HTTP/2, TLS 1.3 hybrid PQC, WebSocket, SSE, Brotli/gzip, `/livez`, `/readyz`, graceful drain                                             |
| `postgresAdapter(config)`                                                                                                                       | `RelationalStorePort & TransactionPort` | Parameterized SQL compilation, `ConnectionPoolManager`, `ReplicaFailoverRouter`, `SchemaDriftGuard`, IAM auth mode, slow-query parameter scrubbing |
| `valkeyAdapter(config)`                                                                                                                         | `KeyValueCachePort & LockPort`          | Multi-node TLS 1.3 config, singleflight flag, jittered TTLs, distributed locks with fencing                                                        |
| `natsBrokerAdapter(config)`                                                                                                                     | `BrokerPort`                            | JetStream server list, outbox relay tuning, dead-letter routing, TLS 1.3 config                                                                    |
| `standardAdapters`                                                                                                                              | `AdapterRegistry`                       | Pre-registered map (`memory`, `postgres`, `valkey`, `nats`, `http`, `kms-pqc`) for `bootstrapPlatform`                                             |
| `inMemoryDatabase()`, `inMemoryCache()`, `inMemoryBroker()`, `inMemoryTransport()`, `inMemorySecrets()`, `inMemoryBucket()`, `inMemorySearch()` | Certified test adapters                 | Full transactional savepoint rollback, fencing tokens, singleflight, DLQ, and zero-Docker speed                                                    |

_Source: `packages/server/src/database-cache/factories/*.ts` and `packages/server/src/database-cache/adapters/*.ts`._

Inspect Layer 6 runtime helpers when building custom drivers. `ConnectionPoolManager` enforces bounded pool sizing and dynamic credential rotation, while `ReplicaFailoverRouter` ejects unhealthy or lagging replicas. `SchemaDriftGuard` verifies migration checksums on boot, and `DriverTelemetryScrubber` strips bound parameters from SQL and cache command logs.
