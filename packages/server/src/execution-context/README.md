# Execution Context Substrate

The `@voloux/server/execution-context` subpath provides the ambient request carrier and distributed trace propagation primitives for `@voloux/server`. It binds immutable request metadata, deadlines, transaction handles, and fencing tokens to Node.js `AsyncLocalStorage` so lower layers access request state without threading parameters through every signature. This module targets the Node.js runtime (`node:async_hooks`, `node:crypto`, and `node:perf_hooks`).

## Responsibilities

- **Ambient frame isolation:** Bind frozen `ExecutionContextFrame` snapshots to `AsyncLocalStorage` and assign a stable `requestScopeKey` per root invocation so derived child frames share one request-scoped dependency identity.
- **Deadline propagation and clamping:** Enforce monotonic deadlines through `withDeadline`, linking child `AbortController` signals to parent aborts and preventing nested calls from extending an upstream timeout.
- **Tenant and context guards:** Expose `Result`-returning `requireCurrent` and `requireTenantId` checks that fail with `PlatformFault` (`MISSING_EXECUTION_CONTEXT` or `MISSING_TENANT_CONTEXT`) rather than throwing untyped errors.
- **Monotonic write tracking and fencing state:** Track monotonic write timestamps per scope key in an eviction-bounded map and attach immutable fencing tokens to child execution scopes.
- **W3C trace and gRPC timeout propagation:** Parse and serialize W3C `traceparent`, `tracestate`, `baggage`, correlation identifiers, tenant headers, `x-deadline-ms`, and `grpc-timeout` headers while rejecting control characters and malformed identifiers.

## Usage

The example below parses inbound W3C trace and gRPC timeout headers, binds a frozen frame to an `AmbientContextStore`, enters a child span, and serializes outbound propagation headers.

```ts
import {
  AmbientContextStore,
  TraceContextPropagator,
  type ExecutionContextFrame,
} from "@voloux/server/execution-context";

const store = new AmbientContextStore({
  maxRecentWritesEntries: 500,
  strictContextRequiredOnWith: true,
});

const inbound = TraceContextPropagator.parseInbound(
  {
    traceparent: "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01",
    "x-tenant-id": "tenant-acme",
    "grpc-timeout": "5000m",
  },
  { defaultTimeoutMs: 10_000, trustTenantHeader: true },
);

const controller = new AbortController();
const frame: ExecutionContextFrame = {
  correlationId: inbound.correlationId,
  traceId: inbound.traceId,
  spanId: inbound.spanId,
  parentSpanId: inbound.parentSpanId,
  traceFlags: inbound.traceFlags,
  tenantId: inbound.tenantId,
  tenantTier: "enterprise",
  actor: null,
  deadlineSignal: controller.signal,
  deadlineAtMonotonicMs: performance.now() + inbound.timeoutMs,
  idempotencyKey: null,
  activeTransaction: null,
  isPublicRoute: false,
  recentWrites: new Map(),
  fencingTokens: new Map(),
};

const outboundHeaders = store.run(frame, () =>
  store.withSpan(TraceContextPropagator.generateSpanId(), () => {
    const active = store.requireCurrent();
    if (!active.ok) {
      throw new Error(active.error.message);
    }
    return TraceContextPropagator.serialize(active.value);
  }),
);
```

## Exports, Props, and Options

The subpath exports two runtime classes, one shared store instance, and six TypeScript interfaces for frame construction and header propagation.

### Runtime Exports

| Symbol                   | Kind     | Role and Key Methods                                                                                                                                                                                                                                                           |
| :----------------------- | :------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AmbientContextStore`    | Class    | Manages `AsyncLocalStorage` frames via `run`, `getCurrent`, `requireCurrent`, `requireTenantId`, `isAborted`, `getRemainingDeadlineMs`, `snapshot`, `withTransaction`, `withSpan`, `withFencingToken`, `getFencingToken`, `withDeadline`, `recordWrite`, and `getLastWriteMs`. |
| `defaultAmbientContext`  | Instance | Process-wide default `AmbientContextStore` instance constructed with default options and shared by `DiContainer` when no store is passed.                                                                                                                                      |
| `TraceContextPropagator` | Class    | Static W3C and gRPC header codec exposing `parseInbound`, `serialize`, `generateTraceId`, and `generateSpanId`.                                                                                                                                                                |

_Source: `packages/server/src/execution-context/index.ts`, `runtime/ambient_context_store.ts`, and `propagation/trace_context_propagator.ts`._

### Configuration Options and Core Types

| Type and Property                                        | Type        | Default                      | Constraint or Behavior                                                                                                                                                          |
| :------------------------------------------------------- | :---------- | :--------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `AmbientContextStoreOptions.maxRecentWritesEntries`      | `number`    | `1000`                       | Finite number `>= 1` (throws `RangeError` otherwise); evicts oldest scope keys in insertion order.                                                                              |
| `AmbientContextStoreOptions.strictContextRequiredOnWith` | `boolean`   | `false`                      | When `true`, `with*` helpers throw `Error` outside an active frame instead of running `fn` directly.                                                                            |
| `AmbientContextStoreOptions.clock`                       | `ClockPort` | `performance.now`            | Monotonic clock source for `getRemainingDeadlineMs` and `withDeadline`.                                                                                                         |
| `ExecutionContextFrame.requestScopeKey`                  | `object`    | Fresh `{}` in `run`          | Stable object identity inherited by derived frames for request-scoped dependency resolution.                                                                                    |
| `ExecutionContextFrame.deadlineAtMonotonicMs`            | `number`    | Required                     | Monotonic expiry timestamp; `withDeadline` clamps nested deadlines to `min(parent, now + timeoutMs)`.                                                                           |
| `ParseInboundTraceOptions.defaultTimeoutMs`              | `number`    | `30_000`                     | Finite positive number (throws `RangeError` otherwise); upper bound for parsed client timeouts.                                                                                 |
| `ParseInboundTraceOptions.trustTenantHeader`             | `boolean`   | `true`                       | When `false`, ignores inbound `x-tenant-id` and sets `tenantId` to `null`.                                                                                                      |
| `ParseInboundTraceOptions.strictW3cHex`                  | `boolean`   | `true`                       | Enforces lowercase hexadecimal characters in W3C `traceparent`; `false` accepts uppercase hex.                                                                                  |
| `SerializeTraceOptions.nowMonotonicMs`                   | `number`    | `clock` or `performance.now` | Explicit monotonic timestamp used to compute `x-deadline-ms` and `grpc-timeout`.                                                                                                |
| `SerializeTraceOptions.clock`                            | `ClockPort` | `undefined`                  | Fallback monotonic clock when `nowMonotonicMs` is omitted.                                                                                                                      |
| `SerializeTraceOptions.emitExpiredAsZero`                | `boolean`   | `false`                      | When `false`, clamps remaining budget to `>= 1` ms; when `true`, emits `0` on expiry.                                                                                           |
| `ParsedInboundTrace` / `TraceHeaders`                    | Interfaces  | N/A                          | Inbound parsed trace result and outbound serialized header record (`traceparent`, `tracestate`, `baggage`, `x-correlation-id`, `x-tenant-id`, `x-deadline-ms`, `grpc-timeout`). |

_Source: `packages/server/src/execution-context/types/*.ts`._

## Layout and Scoped Tests

- **`propagation/`:** Houses `TraceContextPropagator`, implementing strict W3C `traceparent` parsing (rejecting version `ff`, non-55-character `00` headers, and all-zero identifiers), URL-encoded `baggage`, and `grpc-timeout` unit conversion (`H`, `M`, `S`, `m`, `u`, and `n`).
- **`runtime/`:** Houses `AmbientContextStore` and the shared `defaultAmbientContext` instance.
- **`types/`:** Defines `AmbientContextStoreOptions`, `ExecutionContextFrame`, `ParseInboundTraceOptions`, `ParsedInboundTrace`, `SerializeTraceOptions`, and `TraceHeaders`.
- **`tests/`:** Contains the isolated unit suite in `execution_context.test.ts` verifying `AsyncLocalStorage` propagation, deadline clamping, bounded write-map eviction, and header sanitization.

Build `@voloux/server` into `dist/` before executing the scoped test suite from the repository root:

```bash
pnpm --filter @voloux/server run build
node --test packages/server/src/execution-context/tests/execution_context.test.ts
```
