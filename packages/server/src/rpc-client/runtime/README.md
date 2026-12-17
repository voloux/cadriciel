# Universal Zero-Node RPC Runtime

The `@voloux/server/rpc-runtime` subpath provides the browser-safe, edge-safe typed RPC client factory, Web Fetch transport, and error model used by both direct catalog clients and packages emitted by `RpcClientCompiler`. This element runs in a universal zero-Node runtime boundary with zero `node:*` imports and zero Node.js globals (`Buffer`, `process`), relying exclusively on standard Web APIs.

## Responsibilities

- **Dual error-mode invocation:** Exposes typed operation methods from a `ServiceCatalogDef` returning `RpcResult<TOutput, TErrorCode>` by default (`"result"`) or unwrapped values throwing `RpcClientError` (`"throw"`), with `.withThrow()` and `.withResult()` mode switchers.
- **Auth and lifecycle interceptors:** Resolves per-call `bearer` or `api-key` credentials, runs `onBeforeRequest` and `onAfterResponse` hooks, and normalizes provider or hook exceptions into typed `RpcError` payloads.
- **Standard Fetch unary transport:** Interpolates `:param` path segments, serializes query parameters or JSON and `"cbor"` bodies, attaches `idempotency-key` headers, and applies jittered exponential backoff honoring `Retry-After`.
- **Server-Sent Events streaming:** Implements `AsyncIterable` streaming over Fetch with SSE frame parsing for `data`, `event`, `id`, and `retry` fields. Invokes `onSseEvent` callbacks and cancels readers cleanly on `AbortSignal` or timeout.
- **Structured fault mapping:** Maps non-2xx responses, malformed payloads (`RESPONSE_DECODE_ERROR`), timeouts (`RPC_TIMEOUT`), and caller aborts (`RPC_ABORTED`) to canonical `FaultClass` metadata without misclassifying decode errors as network retries.

## Usage

```ts
import { defineContract, defineServiceCatalog } from "@voloux/server/api-contract";
import { RpcClientError, createRpcClient } from "@voloux/server/rpc-runtime";
import { schema } from "@voloux/server/schema-engine";

const catalog = defineServiceCatalog({
  name: "users",
  version: "1.0.0",
  operations: {
    getUser: defineContract({
      protocol: "http",
      method: "GET",
      path: "/v1/users/:id",
      auth: { required: true },
      input: schema.object({ id: schema.string() }),
      output: schema.object({ id: schema.string(), email: schema.string() }),
      errors: ["USER_NOT_FOUND"] as const,
    }),
  },
});

const client = createRpcClient(catalog, {
  baseUrl: "https://api.example.com",
  auth: async () => ({ type: "bearer", token: "access-token" }),
  defaultTimeoutMs: 5000,
});

const result = await client.getUser({ id: "usr-1" });
if (!result.ok) {
  console.error(result.error.code, result.error.faultClass);
}

try {
  const user = await client.withThrow().getUser({ id: "usr-1" });
  console.log(user.email);
} catch (error) {
  if (error instanceof RpcClientError) {
    console.error(error.rpcError.statusCode);
  }
}
```

## Exports, Props, and Options

The runtime subpath exports three universal runtime values and 10 TypeScript interfaces.

### Runtime Exports

| Export                 | Kind     | Signature / Inputs                                                                               | Defaults and Constraints                                                                                                           |
| :--------------------- | :------- | :----------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------- |
| `createRpcClient`      | Function | `(catalog, config) => RpcClient<TCatalog, TMode>`                                                | Throws if `catalog.operations` uses reserved names `withThrow` or `withResult`; defaults `errorMode` to `"result"`                 |
| `WebFetchRpcTransport` | Class    | `new WebFetchRpcTransport({ baseUrl, defaultTimeoutMs?, maxBackoffMs?, encoding?, fetchImpl? })` | Implements `RpcTransport` (`send` and `stream`); defaults `10000 ms` timeout, `30000 ms` max backoff, `"json"`, `globalThis.fetch` |
| `RpcClientError`       | Class    | `new RpcClientError(rpcError)`                                                                   | `Error` subclass with `name = "RpcClientError"` and `readonly rpcError: RpcError<TCode>`                                           |

_Source: `packages/server/src/rpc-client/runtime/index.ts`, `factories/`, `transport/`, and `errors/`._

### Configuration and Call Options

| Interface         | Property                                       | Type                                            | Default / Behavior                                                                                                                                  |
| :---------------- | :--------------------------------------------- | :---------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RpcClientConfig` | `baseUrl`                                      | `string`                                        | Required; trailing slash is stripped by `WebFetchRpcTransport`                                                                                      |
| `RpcClientConfig` | `auth`                                         | `() => Promise<RpcAuthConfig> \| RpcAuthConfig` | Supports `"bearer"`, `"api-key"`, `"none"`; thrown errors emit `AUTH_PROVIDER_ERROR` (HTTP 401)                                                     |
| `RpcClientConfig` | `errorMode`                                    | `"result" \| "throw"`                           | Default `"result"`; overridable per instance via `.withThrow()` and `.withResult()`                                                                 |
| `RpcClientConfig` | `defaultTimeoutMs`, `maxBackoffMs`, `encoding` | `number`, `number`, `"json" \| "cbor"`          | Defaults `10000 ms`, `30000 ms`, `"json"`                                                                                                           |
| `RpcClientConfig` | `headers`, `transport`, `fetchImpl`            | Header map, `RpcTransport`, `typeof fetch`      | Custom `transport` bypasses default `WebFetchRpcTransport`; streaming throws `STREAM_UNSUPPORTED` (HTTP 501) if `stream` is undefined               |
| `RpcClientConfig` | `onBeforeRequest`, `onAfterResponse`           | Interceptor callbacks                           | Errors emit `REQUEST_INTERCEPTOR_ERROR` or `RESPONSE_INTERCEPTOR_ERROR` (HTTP 500)                                                                  |
| `RpcCallOptions`  | `signal`, `timeoutMs`, `headers`, `encoding`   | Per-call overrides                              | `signal` aborts return `RPC_ABORTED` (HTTP 499, non-retryable); missing `:param` returns `MISSING_PATH_PARAM` (HTTP 400)                            |
| `RpcCallOptions`  | `idempotencyKey`, `maxRetries`, `onSseEvent`   | `string`, `number`, SSE metadata hook           | Auto-generates UUID `idempotency-key` when `idempotencyRequired` is true; `maxRetries` defaults to `2` for `GET` or idempotent calls, `0` otherwise |

_Source: `packages/server/src/rpc-client/runtime/types/` and `packages/server/src/rpc-client/runtime/transport/web_fetch_rpc_transport.ts`._

This subpath exports all 10 runtime types: `RpcAuthConfig`, `RpcCallOptions`, `RpcClient`, `RpcClientConfig`, `RpcError`, `RpcOperationMethod`, `RpcRequestInterceptorContext`, `RpcResponseInterceptorContext`, `RpcResult`, and `RpcTransport`.

## Layout and Scoped Tests

- **`errors/`:** Defines `RpcClientError`.
- **`factories/`:** Implements `createRpcClient`, auth header resolution, and request/response interceptors.
- **`transport/`:** Implements `WebFetchRpcTransport` for JSON/CBOR unary requests, retry backoff, and SSE streaming.
- **`types/`:** Defines all 10 universal client, transport, error, and interceptor TypeScript interfaces.

The colocated RPC client suite at `packages/server/src/rpc-client/tests/rpc_client.test.ts` verifies runtime behavior. Building `@voloux/server` precedes running `node --test`:

```bash
pnpm --filter @voloux/server run build
node --test packages/server/src/rpc-client/tests/rpc_client.test.ts
```
