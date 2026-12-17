# Platform Bootstrap, Preflight, and Runtime Lifecycle

The `@voloux/server/bootstrap` subpath composes a running `@voloux/server` microservice from cloud workload identity detection, five-step startup preflight checks, dependency injection graph freezing, event-loop lag load shedding, and bounded graceful shutdown. This element executes in the Node.js runtime as the service composition root using `node:perf_hooks` and `node:process`.

## Responsibilities

- **Zero-hardcoding cloud bootstrap:** Detects runtime identity across AWS, GCP, Azure, Kubernetes Vault, and local environments via `WorkloadIdentityDetector`, merges layered configuration, and instantiates registered adapters through `bootstrapPlatform`.
- **Deterministic test composition:** Provisions a full in-memory runtime with `DeterministicClock` and `DeterministicIdGenerator` via `createTestRuntime` for fast isolated service tests.
- **Five-step startup preflight:** Validates configuration and secret-store connectivity, Node.js and OpenSSL post-quantum floors, dependency injection graph and adapter capabilities, adapter pings and schema checksums, and cryptographic self-tests through `PreflightPipeline`.
- **Event-loop overload protection:** Samples event-loop delay percentiles via `EventLoopLagMonitor` and exposes overload signals to `ControllerExecutionPipeline` for automatic load shedding.
- **Ordered graceful teardown:** Fails readiness probes, drains ingress, pauses broker consumption and outbox relays, runs custom hooks, flushes telemetry, and disposes container resources in reverse topological order via `GracefulShutdownCoordinator`.

## Usage

```ts
import { defineContract } from "@voloux/server/api-contract";
import { createTestRuntime } from "@voloux/server/bootstrap";
import { defineController } from "@voloux/server/controller";
import { ok } from "@voloux/server/result-pipeline";
import { schema } from "@voloux/server/schema-engine";

const statusContract = defineContract({
  protocol: "http",
  method: "GET",
  path: "/v1/status",
  auth: { required: false, public: true, auditJustification: "Service readiness check" },
  input: schema.object({}),
  output: schema.object({ healthy: schema.boolean() }),
  errors: [] as const,
});

const statusController = defineController({
  contract: statusContract,
  inject: {},
  handle: async () => ok({ healthy: true }),
});

const env = createTestRuntime({
  controllers: [statusController],
  preflight: { mode: "collect-all", stepTimeoutMs: 5000 },
});

const started = await env.runtime.start();
if (started.ok) {
  console.log(env.runtime.state, started.value.steps.length);
  const stages = await env.runtime.stop();
  console.log(stages);
}
```

## Exports, Props, and Options

The bootstrap subpath exports three composition factories, five runtime orchestration classes, and six configuration and report types.

### Factories, Detectors, and Runtime Classes

| Export                        | Kind     | Signature / Inputs                                                                                       | Defaults and Constraints                                                                                                                                                  |
| :---------------------------- | :------- | :------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `bootstrapPlatform`           | Function | `(options: BootstrapPlatformOptions)`                                                                    | Detects identity, defaults `version` to `"1.0.0"` and `environment` to `"development"` (local) or `"production"` (cloud); returns `{ identity, runtime, resolvedConfig }` |
| `createPlatform`              | Function | `(config: PlatformConfig) => PlatformRuntime`                                                            | Thin factory returning `new PlatformRuntime(config)`                                                                                                                      |
| `createTestRuntime`           | Function | `(overrides) => { runtime, clock, ids, database, cache, broker, crypto, telemetry, transport, secrets }` | Defaults `service` to `test-service` `0.0.1` (`"test"`) with all in-memory adapters and deterministic clock                                                               |
| `PlatformRuntime`             | Class    | `new PlatformRuntime(config)`                                                                            | Lifecycle states: `"idle"`, `"starting"`, `"running"`, `"stopping"`, `"stopped"`; exposes `runPreflight`, `start`, `stop`, `dispatch`, `getAddress`                       |
| `WorkloadIdentityDetector`    | Class    | `detect(env = process.env, { strictWorkloadMarkers? })`                                                  | Resolves `"aws"`, `"gcp"`, `"azure"`, `"kubernetes-vault"`, or `"local"`; `strictWorkloadMarkers: true` ignores bare `GOOGLE_CLOUD_PROJECT`                               |
| `PreflightPipeline`           | Class    | `run(input) => Promise<PreflightReport>`                                                                 | Runs five built-in steps plus `customChecks`; `mode` defaults to `"fail-fast"`; supports `"collect-all"` and positive `stepTimeoutMs`                                     |
| `EventLoopLagMonitor`         | Class    | `new EventLoopLagMonitor(thresholdMs = 100, { resolutionMs?, resetIntervalMs? })`                        | Defaults `thresholdMs: 100 ms`, `resolutionMs: 20 ms`, `resetIntervalMs: 5000 ms`; exposes `getP99LagMs`, `getSnapshot`, `isOverloaded`, `setForcedOverloadForTesting`    |
| `GracefulShutdownCoordinator` | Class    | `new GracefulShutdownCoordinator(options)`                                                               | Default `graceMs: 25000 ms`; `registerSignals` defaults to `["SIGINT", "SIGTERM"]` and routes second signal to `onForceExit`                                              |

_Source: `packages/server/src/bootstrap/index.ts`, `factories/`, `identity/`, `preflight/`, and `runtime/`._

### Key Configuration Props

| Type             | Property Group          | Fields                                                                                                                              | Default / Constraint                                                                                                |
| :--------------- | :---------------------- | :---------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------ |
| `PlatformConfig` | `service`               | `name`, `version`, `environment`                                                                                                    | Required service metadata; `environment` is `"development" \| "staging" \| "production" \| "test"`                  |
| `PlatformConfig` | Required adapters       | `transport`, `database`, `cache`, `broker`, `crypto`, `telemetry`                                                                   | Bound as singletons in `DiContainer`; `database`, `cache`, `broker`, and optional `secrets` register disposal hooks |
| `PlatformConfig` | Application graph       | `controllers` (required), `settings`, `repositories`, `internalServices`, `services`                                                | Bound and instantiated once on `start()`; `configValues` feeds `settings` hydration                                 |
| `PlatformConfig` | `resilience`            | `eventLoopLagSheddingMs`, `eventLoopLagResolutionMs`, `eventLoopLagResetIntervalMs`, `gracefulShutdownTimeoutMs`, `maxReplicaLagMs` | Lag defaults `100 ms` / `20 ms` / `5000 ms`; `shutdown.graceMs` overrides `gracefulShutdownTimeoutMs`               |
| `PlatformConfig` | `outboxRelay`           | `pollIntervalMs`, `batchSize`, `autoStart`                                                                                          | `autoStart` defaults to `false`; started worker rolls back if `transport.start()` fails                             |
| `PlatformConfig` | `preflight`, `shutdown` | `mode`, `stepTimeoutMs`, `customChecks`; `graceMs`, `hooks`, `onStageError`, `onForceExit`                                          | `shutdown` stages execute sequentially within the shared grace deadline                                             |

_Source: `packages/server/src/bootstrap/types/`._

Exported types include `BootstrapPlatformOptions`, `EventLoopLagSnapshot`, `PlatformConfig`, `PlatformRuntimeState`, `PreflightReport`, and `WorkloadIdentityInfo`.

## Layout and Scoped Tests

- **`factories/`:** Implements `bootstrapPlatform`, `createPlatform`, and `createTestRuntime`.
- **`identity/`:** Implements `WorkloadIdentityDetector` for cloud and local environment probing.
- **`preflight/`:** Implements the five-step `PreflightPipeline` with per-step timeout isolation.
- **`runtime/`:** Implements `PlatformRuntime`, `EventLoopLagMonitor`, and `GracefulShutdownCoordinator`.
- **`types/`:** Defines configuration, runtime state, identity, lag snapshot, and preflight report types.
- **`tests/`:** Verifies workload detection, preflight failure modes, lag shedding, and ordered shutdown.

Building `@voloux/server` precedes running the scoped test suite directly with Node.js:

```bash
pnpm --filter @voloux/server run build
node --test packages/server/src/bootstrap/tests/bootstrap.test.ts
```
