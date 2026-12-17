# API Contract Layer (Layer 1)

`@voloux/server/api-contract` implements Layer 1 of `@voloux/server`, declaring transport-agnostic endpoint contracts, service catalogs, major-version lifecycle routing, and hardened JSON or CBOR wire framing. Layer 2 controllers bind directly to these definitions while zero-Node RPC clients compile typed stubs from the same catalogs. This module is a universal ES2024 package with zero `node:*` imports.

## Responsibilities

- **Declarative contract and catalog validation:** Validates and freezes endpoint contracts (`defineContract`) and duplicate-checked operation catalogs (`defineServiceCatalog`) before runtime registration.
- **Version routing and deprecation headers:** Resolves requested major versions across paths and headers, emits `x-api-version`, `deprecation`, `sunset`, and `link` headers, and blocks expired contracts via `ContractVersionRouter`.
- **Content negotiation and wire framing:** Negotiates JSON, CBOR, and protobuf-JSON encodings while serializing or deserializing bounded payloads through `WireFramer` and `CborCodec`.
- **BREACH-safe compression policy:** Evaluates `Accept-Encoding` quality values in `WireFramer.shouldCompress` while defaulting authenticated and cookie-bearing traffic to `"identity"` unless explicitly cleared of dynamic secrets.

## Usage

```ts
import {
  ContractVersionRouter,
  defineContract,
  defineServiceCatalog,
  WireFramer,
} from "@voloux/server/api-contract";
import { schema } from "@voloux/server/schema-engine";

const createOrder = defineContract({
  name: "createOrder",
  protocol: "http",
  method: "POST",
  path: "/v1/orders",
  auth: { required: true, scopes: ["orders:write"] },
  rateLimit: { maxRequests: 100, windowMs: 60_000, keyBy: "tenant" },
  idempotency: { required: true, ttlMs: 86_400_000 },
  limits: { maxBodyBytes: 65_536 },
  input: schema.object({ itemId: schema.uuid(), quantity: schema.int().min(1) }),
  output: schema.object({ orderId: schema.uuid() }),
  errors: ["OUT_OF_STOCK"] as const,
});

const catalog = defineServiceCatalog("orders", { version: "1.0.0", operations: { createOrder } });

const requestedVersion = ContractVersionRouter.resolveRequestedVersion({
  path: "/v1/orders",
  headers: { accept: "application/cbor" },
});
const lifecycle = ContractVersionRouter.checkLifecycle(
  catalog.operations.createOrder,
  requestedVersion,
);
const encoding = WireFramer.negotiateEncoding("application/cbor, application/json;q=0.8");
const frame = WireFramer.serialize({ orderId: "01947100-0000-7000-8000-000000000001" }, encoding);
console.log(lifecycle.ok, frame.contentType, frame.bytes.byteLength);
```

## Exports, Props, and Options

Every builder, version router, wire codec, and policy type listed below is re-exported from `@voloux/server/api-contract`.

### Builders, Versioning, and Framing

| Export                  | Kind     | Key Methods and Parameters                                                                                                                          | Defaults and Constraints                                                                                                                                                                                                                                                         |
| :---------------------- | :------- | :-------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `defineContract`        | Function | `defineContract(def)`                                                                                                                               | Validates non-empty `path`, finite positive `timeoutMs` / `limits` / `rateLimit` numbers, `public: true` plus non-empty `auditJustification` when `auth.required === false`, valid ISO-8601 deprecation dates, and header-safe `successorPath`; deep-freezes policies and `def`. |
| `defineServiceCatalog`  | Function | `defineServiceCatalog(name, { version, operations, allowDuplicateRoutes? })`                                                                        | Validates non-empty `name` and `version`; throws on duplicate `protocol:method:path` keys unless `allowDuplicateRoutes: true`; returns a frozen `ServiceCatalogDef`.                                                                                                             |
| `ContractVersionRouter` | Class    | `extractMajorVersion(contract)`, `resolveRequestedVersion({ path, headers })`, `checkLifecycle(contract, requestedVersion, nowMs = Date.now())`     | Defaults major version to `"v1"`; resolves version in order: path prefix, `x-api-version`, `accept` `version=` parameter; returns `ValidationFault` (`UNDECLARED_VERSION` or `VERSION_EXPIRED`) or `InternalFault` on invalid timestamps or deprecation metadata.                |
| `WireFramer`            | Class    | `negotiateEncoding(acceptHeader?)`, `serialize(payload, encoding, options?)`, `deserialize(bytes, contentType?, options?)`, `shouldCompress(input)` | Defaults `negotiateEncoding` to `"json"`, `deserialize` `maxBodyBytes` to `16_777_216` (16 MiB), and `shouldCompress` `minCompressBytes` to `512`; strips `__proto__`, `constructor`, and `prototype` during JSON parsing; prefers `"br"` over `"gzip"` on equal quality.        |
| `CborCodec`             | Class    | `CborCodec.encode(value, options?)`, `CborCodec.decode(bytes, options?)`                                                                            | Defaults `maxDepth: 64`, `maxBytes: 16_777_216`, `maxContainerLength: 65_536`, `allowTrailingBytes: false`, `allowBigInt: false`, and `rejectDuplicateKeys: false`; strips forbidden prototype keys and rejects circular references or invalid `Date` values.                    |

_Source: `packages/server/src/api-contract/index.ts`, `builders/`, `framing/`, and `versioning/`._

### Contract Policies and Wire Option Types

| Export                      | Key Properties or Union Values                                                                                                                                                                                                             | Constraints and Behavior                                                                                                       |
| :-------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------- |
| `ContractDef`               | `protocol`, `path`, `input`, `output`, `errors`, plus optional `name`, `method`, `version`, `description`, `auth`, `rateLimit`, `limits`, `timeoutMs`, `idempotency`, `deprecation`, `cacheControl`, `sloTargetMs`, `audit`, `compression` | Readonly endpoint descriptor parameterized over input schema, output schema, domain error codes, and protocol.                 |
| `ServiceCatalogDef`         | `{ name: string; version: string; operations: Readonly<Record<string, ContractDef>> }`                                                                                                                                                     | Frozen named collection of endpoint contracts consumed by runtime registration and RPC client generation.                      |
| `ContractProtocol`          | `"http" \| "ws" \| "sse" \| "grpc" \| "event"`                                                                                                                                                                                             | Transport protocol union enforced on contract definitions.                                                                     |
| `HttpMethod`                | `"GET" \| "POST" \| "PUT" \| "PATCH" \| "DELETE"`                                                                                                                                                                                          | HTTP verb union accepted on HTTP contract definitions.                                                                         |
| `ContractAuthPolicy`        | `{ required: true; scopes?; roles?; tokenSuite?; methods? }` or `{ required: false; public: true; auditJustification }`                                                                                                                    | Public routes require both `public: true` and a non-empty `auditJustification` string.                                         |
| `ContractRateLimitPolicy`   | `{ maxRequests: number; windowMs: number; keyBy: "tenant" \| "actor" \| "ip" \| "composite" }`                                                                                                                                             | Requires finite positive `maxRequests` and `windowMs`.                                                                         |
| `ContractLimitsPolicy`      | `{ maxBodyBytes?; maxHeaderBytes?; maxConcurrency?; allowedMimeTypes? }`                                                                                                                                                                   | Numeric limits must be finite positive numbers when specified.                                                                 |
| `ContractIdempotencyPolicy` | `{ required: boolean; ttlMs?; waitForInFlightMs? }`                                                                                                                                                                                        | Declares idempotency-key enforcement and in-flight deduplication windows.                                                      |
| `ContractDeprecationPolicy` | `{ deprecatedAtIso?; sunsetAtIso: string; successorPath? }`                                                                                                                                                                                | `sunsetAtIso` and optional `deprecatedAtIso` must parse as ISO-8601 dates; `successorPath` forbids control characters and `>`. |
| `WireEncoding`              | `"json" \| "cbor" \| "protobuf"`                                                                                                                                                                                                           | Wire formats negotiated by `WireFramer` (`"protobuf"` serializes as `application/x-protobuf+json`).                            |
| `WireDeserializeOptions`    | `{ maxBodyBytes?: number; cbor?: CborDecodeOptions }`                                                                                                                                                                                      | Bounds total payload size; `CborCodec` receives `Math.min(maxBodyBytes, cbor.maxBytes)`.                                       |
| `CborEncodeOptions`         | `{ maxDepth?; maxBytes?; maxContainerLength? }`                                                                                                                                                                                            | Numeric limits must be non-negative safe integers; defaults are `64`, `16_777_216`, and `65_536`.                              |
| `CborDecodeOptions`         | `{ maxDepth?; maxBytes?; maxContainerLength?; allowTrailingBytes?; allowBigInt?; rejectDuplicateKeys? }`                                                                                                                                   | Boolean flags default to `false`; 64-bit integers outside JavaScript safe range throw unless `allowBigInt: true`.              |

_Source: `packages/server/src/api-contract/types/`._

## Layout and Scoped Tests

- **`builders/`:** Exports `defineContract` and `defineServiceCatalog`.
- **`framing/`:** Exports `CborCodec` and `WireFramer`.
- **`versioning/`:** Exports `ContractVersionRouter`.
- **`types/`:** Exports the 13 contract policy, catalog, CBOR, and wire framing TypeScript types.
- **`tests/`:** Unit and security verification suite in `api_contract.test.ts`.

Build the package before running the scoped test file because tests import compiled JavaScript artifacts from `packages/server/dist/api-contract/`.

```bash
pnpm --filter @voloux/server run build
node --test packages/server/src/api-contract/tests/api_contract.test.ts
```
