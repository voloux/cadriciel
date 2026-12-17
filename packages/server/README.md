# `@voloux/server`

`@voloux/server` is a provider-agnostic, six-layer TypeScript backend microservice platform for Node.js with zero external runtime dependencies. Application engineers write contracts, domain models, business rules, and cloud-neutral resource intents while the runtime automates transport framing, security, transactions, caching, observability, and post-quantum cryptography.

## Prerequisites

Verify these runtime and compiler requirements before adding `@voloux/server` to a service package.

- **Node.js runtime:** Production deployments target Node.js `>=24.7.0` (OpenSSL 3.5+ LTS) for native `ML-KEM-768`, `ML-DSA-65`, `SLH-DSA-SHA2-128s`, and hybrid TLS 1.3 (`X25519MLKEM768`). Node.js `>=22.20.0` works for local development when configured with `allowNode22Shim: true`.
- **TypeScript compiler:** Enable `strict: true`, `exactOptionalPropertyTypes: true`, and `noUncheckedIndexedAccess: true` in `tsconfig.json`.

## Documentation Suite

Use the full documentation suite under `docs/server/` for guided walkthroughs, exact signatures, operational runbooks, and cookbook patterns.

| Guide                                                                             | Topics Covered                                                                                               |
| :-------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------- |
| [Voloux Documentation Hub](../../docs/README.md)                                  | Repository-wide architecture specification, governance policies, and cross-package guide hub                 |
| [API Usage Guide and Quick Start](../../docs/server/README.md)                    | Prerequisites, 22-export map, architectural flowchart, and five-minute quick start                           |
| [API Reference](../../docs/server/api-reference.md)                               | Complete signatures, options, defaults, and examples for substrates and Layers 1–6                           |
| [Configuration and Operations](../../docs/server/configuration-and-operations.md) | Six-tier config, zero-hardcoding cloud bootstrap, post-quantum cryptography, preflight, shutdown, and CLI    |
| [Infrastructure and RPC Clients](../../docs/server/infrastructure-and-rpc.md)     | Ten cloud-agnostic resource primitives, provisioner drivers, zero-Node RPC compiler, and east-west transport |
| [Patterns, Testing, and Conformance](../../docs/server/patterns-and-testing.md)   | Multi-tenant walkthrough, eight recipes, `createTestRuntime`, six conformance suites, and troubleshooting    |

_Source: `docs/server/` documentation directory._

## Minimal Quick Start

Define a Layer 1 contract, bind a Layer 2 controller, and test it deterministically with `createTestRuntime`.

```ts
import { createTestRuntime, defineContract, defineController, ok, schema } from "@voloux/server";

const healthContract = defineContract({
  protocol: "http",
  method: "GET",
  path: "/v1/ping",
  auth: { required: false, public: true, auditJustification: "Public readiness ping" },
  input: schema.object({}),
  output: schema.object({ status: schema.literal("ok") }),
  errors: [] as const,
});

const healthController = defineController({
  contract: healthContract,
  inject: {},
  handle: async () => ok({ status: "ok" as const }),
});

const env = createTestRuntime({ controllers: [healthController] });
await env.runtime.start();

const res = await env.runtime.dispatch({
  protocol: "http",
  method: "GET",
  path: "/v1/ping",
  headers: {},
  query: {},
  params: {},
  body: undefined,
  rawBodyBytes: 0,
  remoteIp: "127.0.0.1",
  signal: new AbortController().signal,
});

console.log(res.statusCode, res.body);
await env.runtime.stop();
```

## Architectural Topology

Dependencies flow strictly downward from ingress contracts to infrastructure adapters, enforced at lint time by `packages/server/oxlint.config.ts` and statically by `ArchitectureBoundaryAuditor`.

| Folder                                                                                             | Role                                                                                | Runtime Boundary                            |
| :------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------- | :------------------------------------------ |
| [`src/schema-engine/`](./src/schema-engine/README.md)                                              | Schema AST, compiled validators, artifact emitters, and diff engine                 | Universal ES2024 (zero `node:*` imports)    |
| [`src/result-pipeline/`](./src/result-pipeline/README.md)                                          | Discriminated `Result` union, five canonical fault classes, and containment         | Universal ES2024 (zero `node:*` imports)    |
| [`src/domain/`](./src/domain/README.md)                                                            | `ValueObject`, `Entity`, `AggregateRoot`, clocks, and UUIDv7 generators             | Universal ES2024 (zero `node:*` imports)    |
| [`src/ports/`](./src/ports/README.md)                                                              | Provider-agnostic storage, cache, lock, broker, crypto, and transport interfaces    | Universal ES2024 (zero `node:*` imports)    |
| [`src/execution-context/`](./src/execution-context/README.md)                                      | `AsyncLocalStorage` request carrier and W3C Trace Context propagation               | Node.js runtime                             |
| [`src/di/`](./src/di/README.md)                                                                    | Typed dependency injection container with cycle checks and reverse disposal         | Node.js runtime                             |
| [`src/observability/`](./src/observability/README.md)                                              | Automatic boundary spans, schema redaction, and hash-chained audit ledger           | Node.js runtime                             |
| [`src/crypto/`](./src/crypto/README.md)                                                            | Post-quantum envelope encryption, blind indexes, and RFC 9964 tokens                | Node.js 24.7+ native or Node.js 22.20+ shim |
| [`src/api-contract/`](./src/api-contract/README.md)                                                | Layer 1 transport-agnostic contracts, service catalogs, versioning, and CBOR        | Universal ES2024 (zero `node:*` imports)    |
| [`src/controller/`](./src/controller/README.md)                                                    | Layer 2 authentication, authorization, rate limits, idempotency, and error mapping  | Layer 1 and Layer 3 only                    |
| [`src/service/`](./src/service/README.md)                                                          | Layer 3 mappers, unit of work, saga coordinator, outbox, and resilience             | Layer 1 types, Domain, Layer 4, and Ports   |
| [`src/internal-service/`](./src/internal-service/README.md)                                        | Layer 4 caller-agnostic business logic, distributed locks, and entity authorization | Domain, Layer 5 descriptors, and Ports      |
| [`src/persistence/`](./src/persistence/README.md)                                                  | Layer 5 repositories, L1/L2 cache, singleflight, encryption, and guardrails         | Domain and abstract Ports only              |
| [`src/database-cache/`](./src/database-cache/README.md)                                            | Layer 6 pooling, failover, drift checks, HTTP/WS/SSE, Postgres, Valkey, and NATS    | Composition root only                       |
| [`src/config/`](./src/config/README.md)                                                            | Six-tier config loader, `secretRef`, `defineSettings`, and capability checks        | Composition root                            |
| [`src/infrastructure/`](./src/infrastructure/README.md)                                            | Ten cloud-agnostic resource primitives, topology compiler, and provisioners         | Build and composition tooling               |
| [`src/rpc-client/`](./src/rpc-client/README.md) ([`runtime/`](./src/rpc-client/runtime/README.md)) | Zero-Node Web client runtime, catalog compiler, and east-west transport             | Universal runtime plus Node.js east-west    |
| [`src/bootstrap/`](./src/bootstrap/README.md)                                                      | Workload identity detector, five-step preflight, lag shedding, and drain            | Composition root                            |
| [`src/conformance/`](./src/conformance/README.md)                                                  | Six black-box conformance suites across storage, cache, broker, crypto, and RPC     | Verification tooling                        |
| [`src/cli/`](./src/cli/README.md)                                                                  | `voloux-server` CLI for boundary, native escape-hatch, and runtime audits           | Node.js CLI                                 |

_Source: `packages/server/src/` module layout and `packages/server/package.json`._

## Scoped and System-Wide Test Suites

Each of the 20 architectural elements owns a colocated test suite under `src/<element>/tests/*.test.ts` that verifies its invariants in isolation. The package-root `tests/` directory contains only four cross-layer system suites that cannot execute inside a single module: `six_layer_end_to_end.test.ts`, `rpc_platform_end_to_end.test.ts`, `adapter_conformance_system.test.ts`, and `type_inference.test.ts`. Build `dist/` before invoking `node --test` directly on any scoped suite.

## CLI and Verification Commands

Run the workspace verification scripts and the bundled `voloux-server` CLI from the repository root. The CLI supports `--format json|text`, `--strict` on `audit runtime`, `--max-sites <n>` on `audit native`, and repeatable `--exclude <path>` filters on static directory audits.

```bash
pnpm --filter @voloux/server run build
pnpm --filter @voloux/server run check-types
pnpm exec voloux-quality check packages/server
pnpm --filter @voloux/server run test
npx voloux-server audit runtime --format text
npx voloux-server audit boundaries packages/server/src
npx voloux-server audit native packages/server/src --max-sites 0
```

Every command returns exit code `0` when types, style rules, layer boundaries, and test suites pass.

## License

MIT. See [LICENSE](../../LICENSE).
