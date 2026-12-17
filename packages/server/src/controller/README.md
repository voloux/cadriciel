# Layer 2: Protocol Edge Controller

The `@voloux/server/controller` subpath implements Layer 2—the protocol edge of `@voloux/server`—translating inbound transport requests into validated, authenticated, authorized, and idempotent calls to Layer 3 services. Every controller executes inside the Node.js runtime and depends strictly downward on Layer 1 contracts, Layer 3 services, and shared substrates (`@voloux/server/execution-context`, `@voloux/server/observability`, `@voloux/server/crypto`, and `@voloux/server/result-pipeline`).

## Responsibilities

- **Controller definition and passthrough binding:** Declares frozen controller definitions bound to Layer 1 contracts, injected dependency descriptors, optional authorization predicates, unary handlers, and streaming generators.
- **Fail-closed authentication:** Rejects undeclared policies, validates audited public exemptions, and enforces allowed `methods` and `tokenSuite` rules. Verifies post-quantum tokens, OpenID Connect bearers, mutual TLS subjects, and static API keys via constant-time SHA-256 digests.
- **Async fail-closed authorization:** Evaluates contract scopes, roles, and synchronous or asynchronous custom predicates, denying access on false returns or thrown exceptions.
- **Rate limiting and security headers:** Enforces cache-backed tenant, actor, IP, or composite rate limits with trusted proxy resolution. Emits standard security and allowlisted cross-origin headers, attaching `x-ratelimit-*` and `retry-after` on HTTP 429 responses.
- **Actor-scoped idempotency:** Coalesces concurrent replays for mutating routes, hashes canonical payloads with SHA-256 to reject mismatches with HTTP 409, and replays cached responses with `x-idempotency-replayed: true`.
- **Unary and streaming execution:** Enforces load shedding, header limits, body limits, MIME checks, version lifecycles, and route concurrency caps. Runs strict ingress and egress schema stripping, deadline aborts, and per-chunk validation in `executeStream`.
- **Protocol error mapping:** Converts domain conflicts and `PlatformFault` values into RFC 9457 `application/problem+json` responses for HTTP, `application/grpc+json` payloads with gRPC status codes, or structured WebSocket error frames.

## Usage

```ts
import { defineContract } from "@voloux/server/api-contract";
import {
  ControllerExecutionPipeline,
  defineController,
  definePassthroughController,
} from "@voloux/server/controller";
import { schema } from "@voloux/server/schema-engine";

import type { ControllerExecutionDeps } from "@voloux/server/controller";

const createOrderContract = defineContract({
  protocol: "http",
  method: "POST",
  path: "/v1/orders",
  auth: { required: true, methods: ["ml-dsa-jwt", "api-key"], scopes: ["orders:write"] },
  idempotency: { required: true, ttlMs: 86_400_000, waitForInFlightMs: 150 },
  rateLimit: { keyBy: "tenant", maxRequests: 120, windowMs: 60_000 },
  input: schema.object({ sku: schema.string(), quantity: schema.integer() }),
  output: schema.object({ orderId: schema.string() }),
  errors: ["OUT_OF_STOCK"] as const,
});

export const createOrderController = defineController({
  contract: createOrderContract,
  inject: { orderService: orderServiceDescriptor },
  successStatusCode: 201,
  authorize: async ({ actor, input }) => actor !== null && input.quantity > 0,
  handle: async ({ input, deps }) => deps.orderService.placeOrder(input),
});

export const healthPassthrough = definePassthroughController({
  contract: healthContract,
  service: healthServiceDescriptor,
  method: "check",
});

export async function dispatchOrder(
  deps: ControllerExecutionDeps,
  resolvedDeps: Readonly<Record<string, unknown>>,
  request: Parameters<ControllerExecutionPipeline["execute"]>[2],
) {
  const pipeline = new ControllerExecutionPipeline(deps);
  return pipeline.execute(createOrderController, resolvedDeps, request);
}

export function streamOrderEvents(
  deps: ControllerExecutionDeps,
  resolvedDeps: Readonly<Record<string, unknown>>,
  request: Parameters<ControllerExecutionPipeline["executeStream"]>[2],
) {
  const pipeline = new ControllerExecutionPipeline(deps);
  return pipeline.executeStream(orderEventsController, resolvedDeps, request);
}
```

## Exports, Props, and Options

The subpath exports eight runtime builders and classes plus seven TypeScript interfaces and helper types.

| Export                        | Kind     | Key Options and Defaults                                                                                                                                                                      | Constraints and Behavior                                                                                                                                                                                                                                            |
| :---------------------------- | :------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `defineController`            | Function | `name` (defaults to contract name or `protocol:path`), `contract`, `inject`, `successStatusCode` (optional, pipeline defaults to `200`), `authorize`, `handle`, `stream`                      | Throws `RangeError` if `name` is empty or `successStatusCode` is outside integer range `100`–`599`; returns a frozen `ControllerDefinition`                                                                                                                         |
| `definePassthroughController` | Function | `contract`, `service`, `method`, optional `name`, `successStatusCode`, `authorize`, `stream`                                                                                                  | Wraps `defineController` with `{ service }` injection and forwards validated `input` to `deps.service[method](input)`                                                                                                                                               |
| `ControllerExecutionPipeline` | Class    | `ControllerExecutionDeps`: `enforceDeadlineAbort` (`true`), `failOnAuditError` (`false`), `exposeAuthzDetails` (`true`), `exposeErrorDetails` (`true`), `allowedTenantTiers` (eight defaults) | `execute` runs nine preparation stages plus idempotency, containment, and egress validation; `executeStream` validates every chunk, enforces per-step deadline aborts, closes iterators in `finally`, and records stream metrics                                    |
| `AuthVerifier`                | Class    | `clock`, optional `tokenCodec`, `authOptions` (`allowPublicTenantHeader` defaults to `true`)                                                                                                  | Fail-closed when policy is omitted; static `apiKeys` iterate all entries with SHA-256 `timingSafeEqual`; enforces `policy.methods` (aliasing `opaque-token` to `opaque-reference`) and `policy.tokenSuite`; preserves transient infrastructure faults               |
| `AuthzEvaluator`              | Class    | `policy`, `actor`, `tenantId`, optional `customAuthorize`, `exposeAuthzDetails` (`true`)                                                                                                      | Static async `evaluate` checks every required scope (`INSUFFICIENT_SCOPE`), at least one required role (`INSUFFICIENT_ROLE`), and `customAuthorize` (`FORBIDDEN` on false or thrown error)                                                                          |
| `RateLimiter`                 | Class    | `cache`, `clock`, `corsAllowlist` (`[]`), `corsOptions`, `securityHeaders`, `trustedProxies` (`[]`), `failClosedOnCacheError` (`false`)                                                       | Tracks up to 10,000 window ends; emits `x-ratelimit-limit`, `x-ratelimit-remaining`, and `x-ratelimit-reset` on allowed requests and inside HTTP 429 `RATE_LIMIT_EXCEEDED` fault headers; `buildSecurityHeaders` adds transport security headers and `Vary: Origin` |
| `IdempotencyCoordinator`      | Class    | `clock`, `ids`, `cache`, `lockPort`, `scopeByActor` (`true`), `maxKeyLength` (`256`), `lockTtlMs` (`30_000`), `inFlightTtlMs` (`lockTtlMs`), `failClosedOnCacheError` (`false`)               | Rejects missing keys or control characters; canonical SHA-256 hash rejects payload drift (`409`); caches statuses matching `statusCode < 500 && statusCode !== 429 && statusCode !== 408` for `policy.ttlMs ?? 86_400_000` ms; polls `waitForInFlightMs ?? 150` ms  |
| `ProtocolErrorMapper`         | Class    | `error`, `protocol`, `path`, `correlationId`, `securityHeaders`, `exposeErrorDetails` (`true`), `problemBaseUri` (`"https://voloux.dev/problems"`)                                            | Static `toResponse` maps string errors and `PlatformFault` values to HTTP RFC 9457 JSON, gRPC status payloads, or WebSocket frames; forwards safe `details.headers` and `retry-after`                                                                               |

_Source: `packages/server/src/controller/index.ts`, `runtime/controller_execution_pipeline.ts`, `security/*.ts`, and `protocol/protocol_error_mapper.ts`._

| Exported Type             | Purpose and Key Fields                                                                                                                                                       |
| :------------------------ | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AuthVerificationOptions` | Configures static `apiKeys`, dynamic `apiKeyValidator`, `oidcVerifier`, `mtlsResolver`, and `allowPublicTenantHeader`                                                        |
| `ControllerContext`       | Runtime handler input carrying validated `input`, resolved `deps`, ambient `context`, and normalized `request`                                                               |
| `ControllerDefinition`    | Frozen controller contract binding `name`, `contract`, `inject`, `handle`, and optional `authorize`, `successStatusCode`, and `stream`                                       |
| `ControllerErrorUnion`    | Union of contract error literals (`TErrors[number]`) and typed `PlatformFault<TErrors[number]>`                                                                              |
| `ControllerExecutionDeps` | Full dependency bag for `ControllerExecutionPipeline`, including telemetry, audit, cache, locks, CORS, idempotency, tenant tier, and overload hooks                          |
| `IdempotencyRecord`       | Persisted record containing `key`, `payloadHash`, `status` (`"in_flight"` or `"completed"`), optional `response`, and `createdAtMs`                                          |
| `ProblemDetailsResponse`  | RFC 9457 error body with `type`, `title`, `status`, `detail`, `instance`, `code`, `faultClass`, `retryable`, and optional `retryAfterMs`, `correlationId`, and `fieldErrors` |

_Source: `packages/server/src/controller/types/*.ts`._

## Layout and Scoped Tests

The `packages/server/src/controller/` directory groups Layer 2 primitives by responsibility:

- **`builders/`:** Contains `define_controller.ts` and `define_passthrough_controller.ts` for defining typed controllers.
- **`protocol/`:** Contains `protocol_error_mapper.ts` for HTTP, gRPC, and WebSocket fault serialization.
- **`runtime/`:** Contains `controller_execution_pipeline.ts`, implementing unary `execute` and streaming `executeStream` orchestration.
- **`security/`:** Contains `auth_verifier.ts`, `authz_evaluator.ts`, `rate_limiter.ts`, and `idempotency_coordinator.ts`.
- **`types/`:** Defines exported interfaces and union types for controllers, pipeline dependencies, authentication options, idempotency records, and problem details.
- **`tests/`:** Holds the colocated Layer 2 unit suite (`controller_pipeline.test.ts`).

Build `@voloux/server` before executing the scoped test suite so compiled `dist/` imports stay current:

```bash
pnpm --filter @voloux/server run build
node --test packages/server/src/controller/tests/controller_pipeline.test.ts
```
