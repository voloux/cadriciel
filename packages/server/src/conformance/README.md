# Adapter and Platform Conformance Suites

The `@voloux/server/conformance` subpath ships six black-box verification suites that validate storage, cache, distributed lock, broker, post-quantum cryptography, telemetry redaction, and RPC client adapters against `@voloux/server` behavioral contracts. This element runs in the Node.js runtime as verification tooling using `node:crypto` for per-run isolation nonces.

## Responsibilities

- **Relational transaction verification:** Tests ACID rollback, nested savepoint partial rollback, strict tenant isolation, optimistic concurrency conflicts, monotonic fencing tokens, and `AbortSignal` cancellation against any `RelationalStorePort & TransactionPort`.
- **Cache and lock verification:** Validates at least 99% singleflight collapse across 1000 concurrent misses, time-to-live (TTL) jitter bounds within 10%, and distributed lock mutual exclusion, renewal, and monotonic fencing tokens.
- **Broker delivery verification:** Exercises transactional outbox header propagation, poison-pill dead-letter queue routing and replay, and idempotent inbox deduplication against any `BrokerPort`.
- **Post-quantum cryptography verification:** Verifies `CryptoProviderPort` self-tests, zero-downtime key rotation, additional authenticated data mismatch rejection, and RFC 9964 token validation.
- **Telemetry redaction fuzzing:** Runs seeded fuzz iterations to guarantee zero personally identifiable information or secret leaks across telemetry logs and serialized `Error` objects.
- **RPC contract verification:** Validates zero-Node client package compilation, in-process wire serialization round-trips, and `withThrow()` fault-class preservation against a `PlatformRuntime`.

## Usage

```ts
import { defineContract, defineServiceCatalog } from "@voloux/server/api-contract";
import { createTestRuntime } from "@voloux/server/bootstrap";
import {
  runBrokerConformanceSuite,
  runCacheLockConformanceSuite,
  runCryptoConformanceSuite,
  runDatabaseConformanceSuite,
  runRedactionFuzzSuite,
  runRpcConformanceSuite,
} from "@voloux/server/conformance";
import { defineController } from "@voloux/server/controller";
import { InMemoryPqcCryptoAdapter } from "@voloux/server/crypto";
import {
  InMemoryBrokerAdapter,
  InMemoryCacheAdapter,
  InMemoryDatabaseAdapter,
} from "@voloux/server/database-cache";
import { ok } from "@voloux/server/result-pipeline";
import { schema } from "@voloux/server/schema-engine";

const database = new InMemoryDatabaseAdapter();
const cache = new InMemoryCacheAdapter();
const broker = new InMemoryBrokerAdapter();
const crypto = new InMemoryPqcCryptoAdapter();

const pingContract = defineContract({
  protocol: "http",
  method: "GET",
  path: "/v1/ping",
  auth: { required: false, public: true, auditJustification: "Conformance health probe" },
  input: schema.object({}),
  output: schema.object({ ok: schema.boolean() }),
  errors: [] as const,
});
const catalog = defineServiceCatalog({
  name: "probe",
  version: "1.0.0",
  operations: { ping: pingContract },
});
const env = createTestRuntime({
  controllers: [
    defineController({ contract: pingContract, inject: {}, handle: async () => ok({ ok: true }) }),
  ],
});
await env.runtime.start();

const reports = [
  await runDatabaseConformanceSuite(database, { namespacePrefix: "ci" }),
  await runCacheLockConformanceSuite(cache, cache, { seed: 42 }),
  await runBrokerConformanceSuite(broker),
  await runCryptoConformanceSuite(crypto, cache),
  runRedactionFuzzSuite(250, { seed: 42 }),
  await runRpcConformanceSuite({
    catalog,
    runtime: env.runtime,
    sampleOperation: "ping",
    sampleParams: {},
  }),
];

for (const report of reports) {
  console.log(report.suite, report.passed, report.cases.length);
}
await env.runtime.stop();
```

## Exports, Props, and Options

The conformance subpath exports six suite functions and three shared option and result interfaces.

### Conformance Suite Runners

| Export                         | Target Inputs                                                | Suite ID                       | Cases Verified                                                                                                                                                                                      |
| :----------------------------- | :----------------------------------------------------------- | :----------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `runDatabaseConformanceSuite`  | `(adapter: RelationalStorePort & TransactionPort, options?)` | `"database-conformance"`       | Six cases: `acid-rollback`, `savepoint-partial-rollback`, `tenant-isolation`, `optimistic-concurrency`, `fencing-token-monotonicity`, `abort-signal-cancellation`                                   |
| `runCacheLockConformanceSuite` | `(cache: KeyValueCachePort, lock: LockPort, options?)`       | `"cache-lock-conformance"`     | Three cases: `singleflight-1000-collapse`, `ttl-jitter-bounds`, `distributed-lock-and-fencing`                                                                                                      |
| `runBrokerConformanceSuite`    | `(broker: BrokerPort, options?)`                             | `"broker-conformance"`         | Three cases: `outbox-trace-propagation`, `poison-pill-dlq-and-replay`, `inbox-effectively-once-deduplication`                                                                                       |
| `runCryptoConformanceSuite`    | `(crypto: CryptoProviderPort, cache?, options?)`             | `"crypto-conformance"`         | Five cases: `crypto-self-test`, `envelope-encryption-and-zero-downtime-rotation`, `envelope-aad-mismatch-rejection`, `rfc9964-token-verify-and-tamper-rejection`, `rfc9964-expired-token-rejection` |
| `runRedactionFuzzSuite`        | `(iterations = 200, options?)` (synchronous)                 | `"redaction-fuzz-conformance"` | Two cases: `zero-pii-secret-telemetry-leaks`, `raw-error-object-and-url-redaction` (capped at 50 samples); rejects non-positive or non-integer `iterations`                                         |
| `runRpcConformanceSuite`       | `(input, optionsArg?)`                                       | `"rpc-conformance"`            | Three cases: `zero-node-client-compilation`, `wire-serialization-round-trip`, `with-throw-mode`                                                                                                     |

_Source: `packages/server/src/conformance/index.ts` and `packages/server/src/conformance/suites/`._

### Shared Options, RPC Input, and Result Types

| Type                           | Property                                                | Type                                                    | Default / Behavior                                                                                                                 |
| :----------------------------- | :------------------------------------------------------ | :------------------------------------------------------ | :--------------------------------------------------------------------------------------------------------------------------------- |
| `ConformanceSuiteOptions`      | `namespacePrefix`                                       | `string`                                                | Default `"conf"`; paired with an eight-character UUID nonce to isolate rows, keys, and topics                                      |
| `ConformanceSuiteOptions`      | `cleanup`                                               | `boolean`                                               | Default `true`; deletes test rows, cache keys, opaque tokens, and pending DLQ items in `finally`                                   |
| `ConformanceSuiteOptions`      | `clock`                                                 | `ClockPort`                                             | Optional deterministic or system clock injected into suites                                                                        |
| `ConformanceSuiteOptions`      | `seed`                                                  | `number`                                                | Seeded PRNG state; defaults to `1592642254` (cache-lock) and `99539473` (redaction fuzz)                                           |
| `ConformanceSuiteOptions`      | `filter`                                                | `readonly string[] \| ((caseName: string) => boolean)`  | Restricts execution to matching case names                                                                                         |
| `runRpcConformanceSuite` input | `catalog`, `runtime`, `sampleOperation`, `sampleParams` | Required RPC probe fields                               | Optional `authHeaders`, `errorCase` (`operation`, `params`, `expectedCode?`), and `options`                                        |
| `ConformanceSuiteResult`       | `suite`, `passed`, `cases`                              | `string`, `boolean`, `readonly ConformanceCaseResult[]` | `passed` is `true` only when every executed case succeeds; `ConformanceCaseResult` carries `name`, `passed`, and optional `detail` |

_Source: `packages/server/src/conformance/types/` and `packages/server/src/conformance/suites/run_rpc_conformance_suite.ts`._

## Layout and Scoped Tests

- **`suites/`:** Implements all six conformance runner functions with isolated error capture per case.
- **`types/`:** Defines `ConformanceCaseResult`, `ConformanceSuiteOptions`, and `ConformanceSuiteResult`.
- **`tests/`:** Runs the six conformance suites against reference in-memory adapters and verifies filter, cleanup, and failure diagnostics.

Building `@voloux/server` precedes running the scoped test suite directly with Node.js:

```bash
pnpm --filter @voloux/server run build
node --test packages/server/src/conformance/tests/conformance.test.ts
```
