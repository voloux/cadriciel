# Layer 3: Service and Use-Case Orchestration

The `@voloux/server/service` subpath implements Layer 3—use-case orchestration for `@voloux/server`—coordinating transactions, transactional outbox messaging, inbox deduplication, distributed sagas, anti-corruption mappers, and outbound resilience pipelines. Every service executes in the Node.js runtime and depends downward on Layer 1 types, Domain primitives, Layer 4 internal-service descriptors, Ports, and shared substrates.

## Responsibilities

- **Service definition and tracing:** Declares singleton service descriptors with dependency injection tokens, capability checks, wired orchestration helpers, and optional automatic `BoundaryInstrumentor` tracing across synchronous and asynchronous methods.
- **Anti-corruption mapping:** Freezes bidirectional `AclMapper` adapters that convert ingress transfer objects into validated domain values and project domain objects back to response shapes.
- **Transactional unit of work:** Coordinates outer database transactions, nested savepoints with staged outbox and hook snapshot rollback, isolation mismatch enforcement, pre-commit outbox persistence, and isolated post-commit hooks.
- **Transactional outbox and relay:** Stages events and jobs with W3C trace headers inside active transactions, or dispatches immediately when no transaction or delay is active. Runs a single-flight relay worker with dead-letter routing and draining shutdown.
- **Bounded inbox deduplication:** Prevents duplicate message handling through a bounded least recently used in-memory store with expiration, optional distributed cache backing, and concurrent in-flight leader coalescing.
- **Distributed saga coordination:** Executes multi-step workflows with idempotent `sagaId` replay, per-step timeouts, abort propagation, reverse compensations with retry budgets, and `failedCompensations` tracking.
- **Outbound resilience pipeline:** Combines per-attempt circuit breaking, tenant-aware bulkhead limiting, ambient deadline cancellation, idempotent-gated retries, and hedged reads.

## Usage

```ts
import { ok } from "@voloux/server/result-pipeline";
import {
  defineAclMapper,
  defineService,
  InboxDeduplicator,
  OutboxRelayWorker,
} from "@voloux/server/service";

export const orderAcl = defineAclMapper<OrderInputDto, OrderDomain, OrderOutputDto, string>({
  toDomain: (dto) => ok({ id: dto.id, totalCents: dto.totalCents }),
  toDto: (domain) => ({ orderId: domain.id, totalCents: domain.totalCents }),
});

export const checkoutService = defineService({
  name: "checkout",
  inject: { billingInternal: billingInternalDescriptor },
  requiredCapabilities: ["relational-transactions", "broker-publish"],
  methods: ({ deps, tx, events, saga, resilience }) => ({
    placeOrder: async (dto: OrderInputDto) =>
      tx.run(
        async () => {
          const charged = await resilience.execute(
            {
              circuitBreakerKey: "payments",
              bulkheadKey: "payments",
              timeoutMs: 2500,
              idempotent: true,
              maxRetries: 2,
              hedgedReadDelayMs: 150,
            },
            async (signal) => deps.billingInternal.charge(dto.id, signal),
          );
          if (!charged.ok) {
            return charged;
          }
          await events.publish("orders.placed", { orderId: dto.id });
          return saga.execute("order-fulfillment", { orderId: dto.id }, fulfillmentSteps);
        },
        { isolation: "serializable", isolationMismatchPolicy: "reject" },
      ),
  }),
});

export const inbox = new InboxDeduplicator({ maxEntries: 25_000, ttlMs: 3_600_000 });
export const relay = new OutboxRelayWorker({ database, broker, clock, batchSize: 100 });
```

## Exports, Props, and Options

The subpath exports 10 runtime builders and classes alongside nine TypeScript interfaces.

| Export                       | Kind     | Key Options and Defaults                                                                                                                                                                                                                                  | Constraints and Behavior                                                                                                                                                                                                                                |
| :--------------------------- | :------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `defineService`              | Function | `ServiceConfig`: `name`, `inject`, optional `requiredCapabilities` (`[]`), `methods`                                                                                                                                                                      | Produces a frozen singleton `ServiceDescriptor` with token `service.<name>`; wires `tx`, `events`, `queues`, `saga`, `resilience`, `clock`, and `ids`; wraps callable methods with `instrumentor.traceResult` when provided                             |
| `defineAclMapper`            | Function | `AclMapper`: `toDomain`, `toDto`                                                                                                                                                                                                                          | Returns a frozen bidirectional mapper separating transport transfer objects from domain types                                                                                                                                                           |
| `UnitOfWorkRunner`           | Class    | `UowOptions`: `isolation` (`"readCommitted"`), `propagation` (`"required"`), `isolationMismatchPolicy` (`"ignore"`), `onBeforeCommit`, `onAfterCommit`, `onRollback`, `onPostCommitHookError`                                                             | Nested `required` calls open savepoints (`sp_<n>`) and roll back staged outbox, audit, and hook buffers on error; flushes staged outbox rows before commit; isolates post-commit hook exceptions so committed outcomes stay intact                      |
| `TransactionalOutboxService` | Class    | `database`, `broker`, `ambientContext`, `clock`, `ids`, `defaultMaxAttempts` (`8`); per-call `schema`, `partitionKey`, `priority`, `delayMs`, `maxAttempts`, `headers`                                                                                    | Validates optional payload schema and appends W3C trace headers; stages records into active transactions or appends and publishes immediately unless `delayMs > 0`                                                                                      |
| `OutboxRelayWorker`          | Class    | `batchSize` (`200`), `pollIntervalMs` (`50`), `baseBackoffMs` (`50`), `maxBackoffMs` (`60_000`), `backoffMultiplier` (`2`), `jitterStrategy` (`"full"`), `lockPort`, `lockResourceKey` (`"outbox:relay"`), `lockTtlMs` (`max(5000, pollIntervalMs * 10)`) | Enforces single-flight execution across overlapping `relayOnce()` and timer cycles; publishes exhausted records to `publishToDlq`; `stop(graceMs?)` pauses polling and drains the in-flight batch                                                       |
| `InboxDeduplicator`          | Class    | `maxEntries` (`50_000`), `ttlMs` (`86_400_000`), `clock`, `cache`, `cacheKeyPrefix` (`"inbox:dedup:"`)                                                                                                                                                    | Rejects empty `eventId` with `INVALID_EVENT_ID`; maintains bounded least recently used and expiration eviction in memory with optional distributed cache lookup and concurrent leader coalescing                                                        |
| `SagaCoordinator`            | Class    | `clock`, `ids`, `defaultStepTimeoutMs`, `maxCompensationRetries` (`0`), `maxInMemoryRecords` (`10_000`), `onCompensationFailed`                                                                                                                           | Validates unique non-empty step names; replays completed `sagaId` states; enforces per-step or default timeouts (`SAGA_STEP_TIMEOUT`) and abort signals (`SAGA_ABORTED`); records unrecovered rollbacks in `failedCompensations` with status `"failed"` |
| `ResiliencePipeline`         | Class    | `clock`, `ambientContext`, `maxDynamicEntries` (`1000`); `ResiliencePolicy`: `idempotent`, `maxRetries` (`0`), `baseBackoffMs` (`25`), `maxBackoffMs` (`1000`), `timeoutMs`, `hedgedReadDelayMs`, `circuitBreakerKey`, `bulkheadKey`                      | Gates retries and hedged reads strictly on `idempotent: true`; evaluates circuit breakers per attempt (`TransientInfrastructureFault` trips by default); acquires tenant-scoped bulkheads; bounds dynamic entries via least recently used eviction      |
| `CircuitBreaker`             | Class    | `clock`, `failureThreshold` (`5`), `windowMs` (`10_000`), `openDurationMs` (`5000`), `mode` (`"rollingWindow"`), `halfOpenMaxProbes` (`1`), `halfOpenSuccessThreshold` (`1`), `onStateChange`                                                             | Supports `"rollingWindow"` and `"consecutive"` failure counting; transitions `"open"` to `"halfOpen"` after `openDurationMs` and caps concurrent half-open probes                                                                                       |
| `BulkheadLimiter`            | Class    | `maxConcurrentGlobal` (`200`), `maxConcurrentPerTenant` (`50`), `maxQueueSize` (`0`), `queueTimeoutMs`                                                                                                                                                    | Throws `RangeError` on invalid limits; enforces global and per-tenant concurrency ceilings with optional abortable wait queues and `getMetrics()` reporting                                                                                             |

_Source: `packages/server/src/service/index.ts`, `builders/define_service.ts`, `uow/unit_of_work_runner.ts`, `outbox/*.ts`, `saga/saga_coordinator.ts`, and `resilience/*.ts`._

| Exported Type        | Purpose and Key Fields                                                                                                                                                                        |
| :------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AclMapper`          | Bidirectional mapping contract exposing `toDomain(dto)` and `toDto(domain)`                                                                                                                   |
| `ResiliencePolicy`   | Per-call policy for timeouts, idempotent retries, backoff, circuit breakers, bulkheads, hedged reads, `AbortSignal`, and observer callbacks                                                   |
| `SagaStateRecord`    | Immutable saga snapshot containing `sagaId`, `name`, `status`, `completedSteps`, `compensatedSteps`, optional `failedCompensations`, `updatedAtIso`, and `failureReason`                      |
| `SagaStep`           | Step descriptor with unique `name`, `execute(state, signal?)`, `compensate(state, signal?)`, and optional `timeoutMs`                                                                         |
| `ServiceConfig`      | Builder input specifying `name`, `inject`, optional `requiredCapabilities`, and `methods(ctx)`                                                                                                |
| `ServiceContext`     | Runtime context injected into `methods`, exposing `deps`, `tx`, `events`, `queues`, `saga`, `resilience`, `clock`, and `ids`                                                                  |
| `ServiceDescriptor`  | Singleton module descriptor extending `ModuleDescriptor` with `dependencies`, `requiredCapabilities`, and `createInstance`                                                                    |
| `ServiceRuntimeDeps` | Infrastructure dependencies passed by the composition root (`transactionPort`, `database`, `broker`, `ambientContext`, `clock`, `ids`, and optional `instrumentor`, `saga`, and `resilience`) |
| `UowOptions`         | Transaction configuration for `isolation`, `propagation`, `isolationMismatchPolicy`, and lifecycle hooks                                                                                      |

_Source: `packages/server/src/service/types/*.ts`._

## Layout and Scoped Tests

The `packages/server/src/service/` directory organizes Layer 3 components into eight subfolders:

- **`acl/`:** Contains `define_acl_mapper.ts` for freezing transfer-to-domain mappers.
- **`builders/`:** Contains `define_service.ts` for constructing instrumented singleton service descriptors.
- **`outbox/`:** Contains `transactional_outbox_service.ts`, `outbox_relay_worker.ts`, and `inbox_deduplicator.ts`.
- **`resilience/`:** Contains `resilience_pipeline.ts`, `circuit_breaker.ts`, and `bulkhead_limiter.ts`.
- **`saga/`:** Contains `saga_coordinator.ts` for compensating multi-step workflows.
- **`uow/`:** Contains `unit_of_work_runner.ts` for nested savepoint and transaction lifecycle management.
- **`types/`:** Declares all exported Layer 3 configuration, context, policy, and record interfaces.
- **`tests/`:** Holds the colocated Layer 3 unit suite (`service_runtime.test.ts`).

Build `@voloux/server` before executing the scoped test suite so compiled `dist/` imports stay current:

```bash
pnpm --filter @voloux/server run build
node --test packages/server/src/service/tests/service_runtime.test.ts
```
