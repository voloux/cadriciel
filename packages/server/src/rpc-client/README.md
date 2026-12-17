# RPC Client Compiler and East-West Transport

The `@voloux/server/rpc-client` subpath compiles Layer 1 service catalogs into standalone zero-Node client packages and audits emitted bundles for server leakage. It also provides a Node.js east-west transport for service-to-service calls and re-exports the universal `@voloux/server/rpc-runtime` API. Compiler and east-west modules target the Node.js runtime, whereas browser and edge bundles should import [`@voloux/server/rpc-runtime`](./runtime/README.md) directly.

## Responsibilities

- **Standalone client package compilation:** Generates six files (`package.json`, `src/index.ts`, `src/types.ts`, `src/client.ts`, `src/validators.ts`, `src/testing.ts`) from any `ServiceCatalogDef` while stripping server-only schema metadata (`encrypted`, `blindIndexed`, `pii`, `secret`).
- **Zero-Node bundle auditing:** Inspects emitted client files with `ZeroNodeBundleAuditor` to reject `node:*` imports, bare Node.js built-ins, CommonJS `require`, `process` globals, `Buffer` globals, server layer imports, and leaked security flags.
- **East-west context propagation:** Wraps `WebFetchRpcTransport` via `platformRpcTransport` to serialize W3C Trace Context headers from `AmbientContextStore` and inject workload identity bearer tokens when no `authorization` header is present.
- **Deadline and resilience alignment:** Clamps outbound request and stream timeouts to the remaining ambient request deadline, composes `AbortSignal.any`, and delegates retries, circuit breakers, and bulkheads to `ResiliencePipeline`.
- **Universal runtime re-export:** Re-exports `createRpcClient`, `RpcClientError`, `WebFetchRpcTransport`, and all 10 runtime types for Node.js consumers.

## Usage

```ts
import { defineContract, defineServiceCatalog } from "@voloux/server/api-contract";
import {
  RpcClientCompiler,
  createRpcClient,
  platformRpcTransport,
} from "@voloux/server/rpc-client";
import { schema } from "@voloux/server/schema-engine";

const ordersCatalog = defineServiceCatalog({
  name: "orders",
  version: "1.0.0",
  operations: {
    getOrder: defineContract({
      protocol: "http",
      method: "GET",
      path: "/v1/orders/:id",
      auth: { required: true },
      input: schema.object({ id: schema.string() }),
      output: schema.named("OrderDto", { id: schema.string(), totalCents: schema.integer() }),
      errors: ["ORDER_NOT_FOUND"] as const,
    }),
  },
});

const compiled = RpcClientCompiler.compile(ordersCatalog, { packageName: "@acme/orders-client" });

const eastWestClient = createRpcClient(ordersCatalog, {
  baseUrl: "https://orders.internal",
  transport: platformRpcTransport({
    baseUrl: "https://orders.internal",
    circuitBreakerKey: "orders-rpc",
    bulkheadKey: "orders-rpc",
    workloadTokenProvider: async () => "workload-jwt",
  }),
});

console.log(
  compiled.zeroNodeAuditPassed,
  compiled.exportedDtoNames,
  typeof eastWestClient.getOrder,
);
```

## Exports, Props, and Options

This subpath exports three Node.js-specific compiler and east-west entrypoints plus the complete universal runtime surface.

### Compiler, Auditor, and East-West Exports

| Export                                                      | Kind       | Signature / Inputs                                   | Defaults and Constraints                                                                                                                   |
| :---------------------------------------------------------- | :--------- | :--------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------- |
| `RpcClientCompiler`                                         | Class      | `compile(catalog, options) => CompiledClientPackage` | Rejects reserved operation names (`withThrow`, `withResult`); enforces DTO collision checks and runs `ZeroNodeBundleAuditor` automatically |
| `ZeroNodeBundleAuditor`                                     | Class      | `audit(files, { excludeTestFiles? })`                | Default `excludeTestFiles: true`; skips `package.json` and comment text; returns `{ passed, violations }`                                  |
| `platformRpcTransport`                                      | Function   | `(options) => RpcTransport`                          | Uses `defaultAmbientContext` and `SystemClock` when omitted; fails fast with HTTP 504 `DEADLINE_EXCEEDED` when ambient deadline expires    |
| `createRpcClient`, `RpcClientError`, `WebFetchRpcTransport` | Re-exports | Re-exported from `@voloux/server/rpc-runtime`        | Identical runtime API; see [`runtime/README.md`](./runtime/README.md)                                                                      |

_Source: `packages/server/src/rpc-client/index.ts`, `compiler/`, and `east-west/platform_rpc_transport.ts`._

### Compiler and East-West Options

| Surface                    | Option / Field                                                           | Type                                     | Default / Constraint                                                                                         |
| :------------------------- | :----------------------------------------------------------------------- | :--------------------------------------- | :----------------------------------------------------------------------------------------------------------- |
| `RpcClientCompilerOptions` | `packageName`                                                            | `string`                                 | Required; written to emitted `package.json` `name`                                                           |
| `RpcClientCompilerOptions` | `runtimePackageSpecifier`                                                | `string`                                 | Default `"@voloux/server/rpc-runtime"`                                                                       |
| `RpcClientCompilerOptions` | `strictDtoCollisions`                                                    | `boolean`                                | Default `true`; throws when two `schema.named(...)` definitions share a name with differing structure        |
| `CompiledClientPackage`    | `files`, `exportedDtoNames`, `zeroNodeAuditPassed`, `zeroNodeViolations` | Readonly metadata and virtual files      | Emits exports `.`, `./validators`, and `./testing` with `sideEffects: false`                                 |
| `platformRpcTransport`     | `baseUrl`                                                                | `string`                                 | Required upstream service origin                                                                             |
| `platformRpcTransport`     | `ambientContext`, `clock`                                                | `AmbientContextStore`, `ClockPort`       | Default `defaultAmbientContext` and `new SystemClock()`                                                      |
| `platformRpcTransport`     | `resilience`, `circuitBreakerKey`, `bulkheadKey`                         | `ResiliencePipeline`, `string`, `string` | When `resilience` is supplied, sets inner `WebFetchRpcTransport` `maxRetries` to `0` to avoid nested retries |
| `platformRpcTransport`     | `workloadTokenProvider`                                                  | `() => Promise<string> \| string`        | Injects `authorization: Bearer <token>` only when callers have not set `authorization`                       |
| `platformRpcTransport`     | `defaultTimeoutMs`, `maxBackoffMs`, `encoding`, `fetchImpl`              | Forwarded to `WebFetchRpcTransport`      | Defaults `10000 ms`, `30000 ms`, `"json"`, and `globalThis.fetch`                                            |

_Source: `packages/server/src/rpc-client/compiler/types/` and `packages/server/src/rpc-client/east-west/platform_rpc_transport.ts`._

This subpath also re-exports all 10 runtime types (`RpcAuthConfig`, `RpcCallOptions`, `RpcClient`, `RpcClientConfig`, `RpcError`, `RpcOperationMethod`, `RpcRequestInterceptorContext`, `RpcResponseInterceptorContext`, `RpcResult`, `RpcTransport`) alongside `CompiledClientPackage` and `RpcClientCompilerOptions`.

## Layout and Scoped Tests

- **`compiler/`:** Houses `RpcClientCompiler`, `ZeroNodeBundleAuditor`, and compiler option types.
- **`east-west/`:** Houses `platformRpcTransport` for Node.js service-to-service RPC with trace, deadline, and resilience integration.
- **`runtime/`:** Houses the zero-Node universal client runtime exposed at `@voloux/server/rpc-runtime`.
- **`tests/`:** Covers client compilation, zero-Node auditing, `WebFetchRpcTransport`, SSE streaming, and `platformRpcTransport` propagation.

Building `@voloux/server` precedes running the scoped test suite directly with Node.js:

```bash
pnpm --filter @voloux/server run build
node --test packages/server/src/rpc-client/tests/rpc_client.test.ts
```
