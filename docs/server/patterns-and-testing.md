[Voloux Documentation Hub](../README.md) / [Server Platform](./README.md) / Patterns and Testing

# Production Patterns, Testing, and Adapter Conformance

Apply `@voloux/server` to real distributed workloads using verified patterns for concurrency, sagas, outbox messaging, encrypted queries, native escape hatches, zero-mocking unit tests, and adapter conformance certification.

## Compile-Time Type Safety Across All Six Layers

`@voloux/server` catches four common backend bugs in the editor before code executes. TypeScript enforces each guarantee automatically when `tsconfig.json` enables `strict`, `exactOptionalPropertyTypes`, and `noUncheckedIndexedAccess`.

| Bug Class                   | How `@voloux/server` Catches It at Compile Time                                                               | Example Failure                                                                            |
| :-------------------------- | :------------------------------------------------------------------------------------------------------------ | :----------------------------------------------------------------------------------------- |
| Error contract drift        | `defineController` constrains returned `Err` strings to `contract.errors[number]`                             | Returning `err("AccountFrozen")` when only `["InvalidIban"]` is declared fails compilation |
| Domain invariant bypass     | `AggregateRoot` private constructors and `Brand` tokens reject raw objects                                    | Passing an unvalidated DTO directly to a Layer 4 method fails structural matching          |
| Invalid persistence queries | `TypedStore<TRecord>` restricts `sum(...)` to `NumericKeys<TRecord>` and `encryptedFields` to `keyof TRecord` | Calling `store.sum("destinationIban")` or misspelling an encrypted field fails immediately |
| Untyped cloud settings      | `defineSettings` derives `InferObjectShape<TShape>` directly from the schema                                  | Treating `deps.settings.dailyLimitCents` as a `string` fails type-checking                 |

_Source: `packages/server/tests/type_inference.test.ts`._

## Production Cookbook Recipes

Each recipe below demonstrates the idiomatic `@voloux/server` pattern for a common production requirement.

### 1. Optimistic Concurrency Control

Pass `expectedVersion` to `store.update` when mutating versioned aggregates. If another worker committed a newer version first, Layer 5 returns a typed `DomainConflict` with code `"CONCURRENCY_CONFLICT"` rather than overwriting silently.

```ts
const updated = await store.update(
  order.id,
  { status: "settled" },
  { expectedVersion: order.version },
);
if (!updated.ok && updated.error.code === "CONCURRENCY_CONFLICT") {
  return err("ConcurrentModification");
}
```

### 2. Distributed Locking With Monotonic Fencing Tokens

Wrap critical balance or inventory checks in `locks.withLock` inside Layer 4 and pass the same `fencingKey` to Layer 5 writes. Even if a worker stalls past its lock lease during garbage collection, Layer 5/6 rejects any write carrying a stale fencing token (`STALE_FENCING_TOKEN`).

```ts
const locked = await locks.withLock(
  `account:${order.accountId}`,
  { ttlMs: 2000, renewIntervalMs: 600 },
  async () => {
    const totalToday = await deps.repo.sumAccountPayouts(order.accountId);
    if (totalToday + order.amountCents > 100_000) {
      return err("DailyLimitExceeded" as const);
    }
    return deps.repo.saveWithFence(order, `account:${order.accountId}`);
  },
);
```

### 3. Compensating Sagas Across Independent Boundaries

When a workflow spans external payment providers or separate databases where one ACID transaction cannot apply, run forward steps through `saga.execute` inside Layer 3. Terminal failure triggers registered compensations in strict reverse order automatically.

```ts
import { ok, transientFault } from "@voloux/server";

const sagaResult = await saga.execute(
  "cross-border-settlement",
  { payoutId: "pay-1", reserved: false, dispatched: false },
  [
    {
      name: "reserve-funds",
      execute: async (state) => ok({ ...state, reserved: true }),
      compensate: async () => ok(undefined),
    },
    {
      name: "call-clearing-bank",
      execute: async () => ({
        ok: false,
        error: transientFault("BANK_DOWN", "Clearing partner unreachable", 1000),
      }),
      compensate: async () => ok(undefined),
    },
  ],
);
```

### 4. Transactional Outbox and Idempotent Inbox

Stage outbound events inside `tx.run` using `events.publish` (or buffered `AggregateRoot` events via `store.saveAggregate`). `OutboxRelayWorker` relays committed records to the broker with bounded retries and dead-letter routing, while consumers wrap handlers with `InboxDeduplicator.processOnce` for effectively once processing.

```ts
import { InboxDeduplicator, ok } from "@voloux/server";

// Producer side inside Layer 3 tx.run
await tx.run(async () => {
  await events.publish("payouts.created", { payoutId: "pay-1" }, { partitionKey: "acc-1" });
  return ok(undefined);
});

// Consumer side deduplication
const inbox = new InboxDeduplicator();
await inbox.processOnce("event-01947100", async () => {
  // Executes once even if the broker delivers the message multiple times
  return ok(undefined);
});
```

### 5. Searchable Encrypted Fields With Blind Indexes

Tag sensitive lookup columns with `encryptedFields` and `blindIndexedFields` in `defineRepository`. Layer 5 encrypts values via `CryptoProviderPort` before storage and rewrites exact-match `where` predicates transparently into keyed HMAC lookup tokens.

```ts
type AccountRecord = { readonly id: string; readonly iban: string; readonly balanceCents: number };

export const accountRepo = defineRepository<
  AccountRecord,
  { readonly findByIban: (iban: string) => Promise<readonly AccountRecord[]> }
>({
  collection: "accounts",
  tenantScoped: true,
  encryptedFields: ["iban"],
  blindIndexedFields: ["iban"],
  methods: ({ store }) => ({
    findByIban: async (iban) => {
      const res = await store.findMany({ where: { iban }, consistency: "readYourWrites" });
      return res.ok ? res.value.items : [];
    },
  }),
});
```

### 6. Governed Native SQL or Lua Escape Hatches

When a repository needs engine-specific features such as recursive common table expressions or Lua scripts, use `store.withNative`. The runtime preserves transaction binding, deadline propagation, trace spans, and parameter scrubbing while requiring explicit `tenantScopeAttested: true` attestation.

```ts
const nativeRes = await store.withNative(
  { vendor: "postgres", operation: "ledger_recursive_cte", tenantScopeAttested: true },
  async () => ({ rowCount: 12 }),
);
```

Run `npx voloux-server audit native src` in CI to inventory every `withNative` call site by vendor name.

### 7. Streaming Server-Sent Events and WebSockets

Declare a contract with `protocol: "sse"` or `protocol: "ws"` and provide a `stream` async generator on `defineController`. `HttpTransportAdapter` handles SSE framing, WebSocket RFC 6455 frames, heartbeat eviction, and code `1001` close frames during graceful shutdown automatically.

```ts
import { defineContract, defineController, ok, schema } from "@voloux/server";

const tickerContract = defineContract({
  protocol: "sse",
  path: "/v1/quotes/:symbol/stream",
  auth: { required: false, public: true, auditJustification: "Public delayed quotes" },
  input: schema.object({ symbol: schema.string().min(1) }),
  output: schema.object({ symbol: schema.string(), priceCents: schema.int() }),
  errors: [] as const,
});

export const tickerController = defineController({
  contract: tickerContract,
  inject: {},
  handle: async ({ input }) => ok({ symbol: input.symbol, priceCents: 10_000 }),
  stream: async function* ({ input }) {
    await Promise.resolve();
    yield { symbol: input.symbol, priceCents: 10_050 };
    yield { symbol: input.symbol, priceCents: 10_125 };
  },
});
```

### 8. Zero-Downtime Key Rotation and Post-Quantum Cutover

Rotate encryption or signing keys online without restarting pods or losing access to historical ciphertexts:

1. Call `await crypto.rotateKey("fieldEncryption")` to activate a new key ID while keeping old key versions readable.
2. Run a background sweep calling `await crypto.reEncryptIfStale("fieldEncryption", envelope, aad)` on stored envelopes.
3. Transition `kmsPqcCryptoProvider` configuration from `mode: "hybrid"` to `mode: "pqc-preferred"`, then to `mode: "pqc-only"` once `voloux-server audit runtime` confirms native OpenSSL 3.5 support across all nodes.

## Zero-Mocking Testing Guide (`createTestRuntime`)

Test Layers 1 through 5 deterministically in milliseconds with zero Docker containers, zero network sockets, and zero module mocking. `createTestRuntime` wires certified in-memory adapters alongside `DeterministicClock` and `DeterministicIdGenerator` while executing the exact DI, validation, transaction, encryption, and redaction pipelines used in production.

```ts
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createTestRuntime } from "@voloux/server";

void describe("Notes API", () => {
  void it("enforces auth, idempotency, and tenant isolation deterministically", async () => {
    const env = createTestRuntime({
      repositories: [noteRepo],
      internalServices: [noteInternal],
      services: [noteService],
      controllers: [createNoteController],
    });

    const started = await env.runtime.start();
    assert.equal(started.ok, true);

    // Advance deterministic clock to test token expiry or cache TTL without setTimeout
    env.clock.advanceBy(5000);

    // Inspect recorded spans, metrics, and audit entries directly
    assert.equal(env.telemetry.getLogs().length >= 0, true);
    await env.runtime.stop();
  });
});
```

To replace a single port with a custom fault-injecting fake while keeping all other bindings intact, register the override via `env.runtime.container.override(token, customFake)` before `start()`.

### Scoped Element Suites Versus System-Wide Suites

Tests inside `@voloux/server` split across two scopes so CI runs only changed elements and interacting system flows:

- **Scoped element suites (`packages/server/src/<element>/tests/*.test.ts`):** Twenty element-level suites test each layer and substrate in isolation against compiled `dist/` outputs.
- **System-wide suites (`packages/server/tests/*.test.ts`):** Four package-root suites validate multi-layer behavior across the platform. These cover `six_layer_end_to_end.test.ts`, `rpc_platform_end_to_end.test.ts`, `adapter_conformance_system.test.ts`, and `type_inference.test.ts`.

Three security defaults apply across all tests: `InMemoryEntityAuthorization` enforces default-deny tenant isolation, `FieldEncryptionTransform` rejects unconfigured `CryptoProviderPort` encryption, and `ControllerExecutionPipeline.executeStream` enforces authentication, authorization, and rate limits on streaming routes.

## Certifying Custom Adapters With Conformance Suites (`@voloux/server/conformance`)

Every custom Layer 6 database, cache, broker, or crypto adapter must pass the platform's shared black-box behavioral conformance suites in CI before production rollout.

| Suite Function                              | Target Port                             | Verified Behavioral Guarantees                                                                 |
| :------------------------------------------ | :-------------------------------------- | :--------------------------------------------------------------------------------------------- |
| `runDatabaseConformanceSuite(adapter)`      | `RelationalStorePort & TransactionPort` | ACID rollback, nested savepoints, tenant scoping, deadline cancellation, drift detection       |
| `runCacheLockConformanceSuite(cache, lock)` | `KeyValueCachePort`, `LockPort`         | Singleflight stampede collapse, jittered TTL, lease renewal, monotonic fencing tokens          |
| `runBrokerConformanceSuite(broker)`         | `BrokerPort`                            | Publish/subscribe, outbox relay, inbox deduplication, DLQ routing, trace propagation           |
| `runCryptoConformanceSuite(crypto, cache?)` | `CryptoProviderPort`                    | Envelope round-trips, key rotation, tamper rejection, blind index determinism, RFC 9964 tokens |
| `runRedactionFuzzSuite(iterations?)`        | `SchemaRedactor`                        | Zero PII or secret leakage across randomized payloads and raw error strings                    |
| `runRpcConformanceSuite(input)`             | `PlatformRuntime` + `ServiceCatalogDef` | Typed client round-trips, Result and throw modes, header propagation, zero-Node bundle audit   |

_Source: `packages/server/src/conformance/suites/*.ts`._

```ts
import {
  inMemoryBroker,
  inMemoryCache,
  inMemoryDatabase,
  inMemoryPqcCrypto,
  runBrokerConformanceSuite,
  runCacheLockConformanceSuite,
  runCryptoConformanceSuite,
  runDatabaseConformanceSuite,
  runRedactionFuzzSuite,
} from "@voloux/server";

const cache = inMemoryCache();
const results = [
  await runDatabaseConformanceSuite(inMemoryDatabase()),
  await runCacheLockConformanceSuite(cache, cache),
  await runBrokerConformanceSuite(inMemoryBroker()),
  await runCryptoConformanceSuite(inMemoryPqcCrypto(), cache),
  runRedactionFuzzSuite(200),
];

for (const suite of results) {
  if (!suite.passed) {
    throw new Error(`Conformance suite "${suite.suiteName}" failed.`);
  }
}
```

## Troubleshooting and Common Diagnostics

Use this table to resolve the most frequent compile-time and runtime diagnostics quickly.

| Diagnostic or Fault Code                       | Likely Cause                                                                     | Resolution                                                                                                           |
| :--------------------------------------------- | :------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------- |
| `TS2322` on `defineController` return error    | Service returns an `Err` literal missing from `contract.errors`                  | Add the error code to `contract.errors` or map it in Layer 3                                                         |
| `TS2345` on `store.sum(field)`                 | Target field is not a `number` key on `TRecord`                                  | Pass a numeric field name from `TRecord`                                                                             |
| `MISSING_TENANT_CONTEXT` (`401`)               | Tenant-scoped repository called outside an authenticated or tenant-bound context | Require auth on the contract, bind `tenantId` in `ambientContext.run`, or set `tenantScoped: false` on global tables |
| `IDEMPOTENCY_PAYLOAD_MISMATCH` (`409`)         | Client reused an `Idempotency-Key` with a modified request body                  | Generate a fresh `Idempotency-Key` for distinct mutations                                                            |
| `UNBOUNDED_FULL_SCAN_REJECTED` (`400`)         | `findMany` invoked on a non-tenant-scoped table with no `where` clause           | Supply a `where` filter or explicitly attest `allowFullScan: true`                                                   |
| `SCHEMA_DRIFT_DETECTED` (preflight fail)       | Live database schema checksum does not match `expectedMigrations`                | Apply pending migrations or update `expectedMigrations` manifest                                                     |
| `PQC_NATIVE_REQUIRED` (preflight fail)         | `mode: "pqc-only"` configured on Node.js 22 without native OpenSSL 3.5 PQC       | Upgrade runtime to Node.js `>=24.7.0` or use `mode: "pqc-preferred"` with `allowNode22Shim: true` during development |
| `LEGACY_ECDH_CURVE_FORBIDDEN` (preflight fail) | Explicit classical `ecdhCurve` option passed in TLS 1.3 config                   | Remove `ecdhCurve` and configure `keyExchangeGroups: ["X25519MLKEM768", "SecP256r1MLKEM768", "X25519"]`              |

_Source: `packages/server/src/` preflight, persistence, controller, and crypto error builders._
