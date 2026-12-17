# Observability Substrate

The `@voloux/server/observability` subpath implements automatic boundary instrumentation, schema-driven secret and personally identifiable information redaction, bounded-cardinality telemetry sanitization, OpenTelemetry Protocol export, and tamper-evident audit logging for `@voloux/server`. Every signal passes through redaction and label sanitization before leaving process memory so credentials and unbounded identifiers cannot leak into logs or metrics. This module targets the Node.js runtime (`node:crypto`, `fetch`, `AbortSignal.timeout`, and `@voloux/server/execution-context`).

## Responsibilities

- **Automatic boundary tracing and metrics:** Wrap layer operations with `BoundaryInstrumentor.traceResult` to create child spans, emit `platform.boundary.duration_ms` histograms and `platform.boundary.errors_total` counters, normalize tenant tiers, and isolate telemetry callback faults.
- **Deterministic OpenTelemetry export:** Batch spans, metrics, and logs in `OtlpTelemetryAdapter` using SHA-256 head sampling that always retains error spans. Bound memory with ring queues, retry HTTP 429 and 5xx failures with exponential backoff, and drain on `dispose`.
- **Tamper-evident commit-chained auditing:** Record canonical SHA-256 payload hashes in `AuditLedger`, deferring hash chaining and optional cryptographic signing to transaction `onCommit` hooks when an active transaction exists. Verify full chain integrity and signatures via `verifyChain`.
- **Schema-aware and freeform redaction:** Scrub schema-tagged secret, encrypted, and personally identifiable fields together with sensitive key names and binary buffers. Freeform scanning masks private keys, Bearer credentials, Basic credentials, JSON Web Tokens, `vopq_` tokens, API keys, emails, international bank account numbers, and Luhn-checked payment card numbers.
- **Cardinality protection:** Strip 17 built-in `UNBOUNDED_METRIC_LABELS` (matched case-insensitively without underscores or hyphens), forbid prototype-pollution keys, and truncate metric label values to a configurable byte ceiling.

## Usage

The example below wires an `OtlpTelemetryAdapter`, a `BoundaryInstrumentor` with an explicit tenant-tier allowlist, and an `AuditLedger` around a traced operation.

```ts
import { DeterministicClock, DeterministicIdGenerator } from "@voloux/server/domain";
import { AmbientContextStore } from "@voloux/server/execution-context";
import {
  AuditLedger,
  BoundaryInstrumentor,
  otlpTelemetry,
  SchemaRedactor,
} from "@voloux/server/observability";
import { ok } from "@voloux/server/result-pipeline";

const clock = new DeterministicClock(1_700_000_000_000);
const ids = new DeterministicIdGenerator();
const ambientContext = new AmbientContextStore();

const telemetry = otlpTelemetry({
  endpoint: "https://otel.example.internal/v1/telemetry",
  sampleRate: 0.25,
  maxRetries: 3,
  retryBaseDelayMs: 200,
});

const instrumentor = new BoundaryInstrumentor({
  telemetry,
  ambientContext,
  clock,
  allowedTenantTiers: ["free", "pro", "enterprise"],
});

const ledger = new AuditLedger({ clock, ids, ambientContext, maxInMemoryRecords: 1000 });

await instrumentor.traceResult({ layer: "service", operation: "updateProfile" }, async () => {
  await ledger.record({
    action: "profile.updated",
    entityType: "Profile",
    entityId: "prof-1",
    after: SchemaRedactor.redactBySchema({ email: "user@example.com" }),
  });
  return ok({ updated: true });
});

await telemetry.dispose();
```

## Exports, Props, and Options

The subpath exports two telemetry adapters, one factory, four instrumentation and sanitization classes, one label blocklist, and 10 TypeScript interfaces.

### Runtime Exports

| Symbol                                   | Kind            | Role and Key Members                                                                                                                                                                                                       |
| :--------------------------------------- | :-------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `OtlpTelemetryAdapter` / `otlpTelemetry` | Class / Factory | Batched HTTP telemetry exporter implementing `TelemetryPort` with deterministic `traceId` sampling, serialized `flush`, retries, and `dispose`.                                                                            |
| `InMemoryTelemetryAdapter`               | Class           | Deterministic in-memory `TelemetryPort` for tests with full redaction and sanitization plus `getSpans`, `getMetrics`, `getLogs`, and `clear`.                                                                              |
| `BoundaryInstrumentor`                   | Class           | Instruments `Result`-returning operations via `traceResult` with child spans, duration histograms, error counters, and fault isolation.                                                                                    |
| `AuditLedger`                            | Class           | Hash-chained, optionally signed audit log exposing `record`, `getRecords`, and `verifyChain` with transaction `onCommit` staging.                                                                                          |
| `SchemaRedactor`                         | Class           | Static redactor exposing `redactBySchema` and `redactFreeformString` for schema metadata, sensitive keys, binary buffers, and secret patterns.                                                                             |
| `TelemetrySanitizer`                     | Class           | Static sanitizer exposing `normalizeLabelKey`, `buildNormalizedUnboundedSet`, `resolveMaxLabelValueLength`, `sanitizeLabels`, and `sanitizeSpan`.                                                                          |
| `UNBOUNDED_METRIC_LABELS`                | Constant        | Frozen 17-key blocklist (`userId`, `subjectId`, `actorId`, `correlationId`, `requestId`, `traceId`, `spanId`, `sessionId`, `idempotencyKey`, `clientIp`, `email`, `ip`, `token`, `phone`, `ssn`, `iban`, and `accountId`). |

_Source: `packages/server/src/observability/index.ts`, `adapters/*.ts`, `audit/audit_ledger.ts`, and `telemetry/*.ts`._

### Configuration Options and Port Types

| Type and Property                                                                 | Type                                                                                                                                                         | Default                                  | Constraint or Behavior                                                                                                                          |
| :-------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------- |
| `OtlpTelemetryConfig.endpoint`                                                    | `string`                                                                                                                                                     | Required                                 | `http://` or `https://` triggers JSON POST export; non-HTTP buffers locally and clears on `flush`.                                              |
| `OtlpTelemetryConfig.sampleRate`                                                  | `number`                                                                                                                                                     | `0.1`                                    | Clamped to `0–1` (non-finite resolves to `1`); error spans bypass sampling at 100%.                                                             |
| `OtlpTelemetryConfig.maxBatchSize`                                                | `number`                                                                                                                                                     | `512`                                    | Floored `>= 1` (`500` if non-finite); evicts oldest buffered item and auto-flushes HTTP endpoints.                                              |
| `OtlpTelemetryConfig.timeoutMs` / `maxRetries` / `retryBaseDelayMs`               | `number`                                                                                                                                                     | `2000` / `2` / `100`                     | Per-request abort timeout and exponential backoff (`base * 2^(attempt - 1)`) for HTTP 429, 5xx, and network errors.                             |
| `OtlpTelemetryConfig.flushIntervalMs` / `headers` / `fetchImpl` / `onExportError` | Optional hooks                                                                                                                                               | Unset / JSON header / `globalThis.fetch` | Unreferenced periodic flush timer, custom headers, injectable fetch client, and fault-isolated error callback.                                  |
| `InMemoryTelemetryConfig` / `OtlpTelemetryConfig` label guards                    | `unboundedLabels`, `maxLabelValueLength`                                                                                                                     | Built-in 17 / `128`                      | Merges extra blocked label keys with `UNBOUNDED_METRIC_LABELS` and truncates values at `>= 1` characters.                                       |
| `AuditLedgerOptions`                                                              | `clock`, `ids`, `ambientContext`, `crypto?`, `signProfile?`, `initialLastRecordHash?`, `maxInMemoryRecords?`, `persistRecord?`, `requireSignaturesOnVerify?` | `"GENESIS"`, unbounded, `true`           | Stages inside `activeTransaction` and chains in commit order; `maxInMemoryRecords: 0` streams through `persistRecord` while tracking head hash. |
| `BoundaryInstrumentorOptions`                                                     | `telemetry`, `ambientContext`, `clock`, `allowedTenantTiers?`, `onTelemetryError?`                                                                           | Eight default tiers                      | Defaults to `free`, `starter`, `standard`, `growth`, `pro`, `business`, `enterprise`, and `internal`; unlisted tiers map to `"other"`.          |
| `RedactionOptions` / `RedactionRule`                                              | `maxDepth?`, `luhnCheckPan?`, `customRules?`, `sensitiveKeyPatterns?`                                                                                        | `32` / `true`                            | Bounds object recursion (`[MaxDepth]`), toggles Luhn payment-card checks, and applies custom regular-expression rules.                          |
| `TelemetryPort` / `SpanRecord` / `MetricRecord` / `LogEntry`                      | Interfaces                                                                                                                                                   | N/A                                      | Canonical telemetry adapter contract and structured signal record shapes.                                                                       |

_Source: `packages/server/src/observability/types/*.ts` and `adapters/otlp_telemetry_adapter.ts`._

## Layout and Scoped Tests

- **`adapters/`:** Contains `OtlpTelemetryAdapter` and `InMemoryTelemetryAdapter`.
- **`audit/`:** Contains `AuditLedger` with canonical JSON hashing, serialized write queue, transaction commit chaining, and signature verification.
- **`constants/` and `factories/`:** Define `UNBOUNDED_METRIC_LABELS` and the `otlpTelemetry` factory.
- **`redaction/` and `telemetry/`:** Contain `SchemaRedactor`, `BoundaryInstrumentor`, and `TelemetrySanitizer`.
- **`types/`:** Defines all 10 telemetry, audit, and redaction contract interfaces.
- **`tests/`:** Contains the isolated unit suite in `observability.test.ts` verifying OpenTelemetry sampling and retries, transaction-staged audit chains, tenant-tier normalization, and redaction rules.

Build `@voloux/server` into `dist/` before executing the scoped test suite from the repository root:

```bash
pnpm --filter @voloux/server run build
node --test packages/server/src/observability/tests/observability.test.ts
```
