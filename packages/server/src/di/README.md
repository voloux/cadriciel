# Dependency Injection Substrate

The `@voloux/server/di` subpath provides the typed dependency injection container, symbol-backed token factory, and canonical platform token catalog for `@voloux/server`. It validates dependency graphs ahead of traffic, blocks captive lifecycle bugs, resolves request-scoped instances through `AmbientContextStore`, and disposes resources in reverse topological order. This module targets the Node.js runtime through its `AsyncLocalStorage`-backed execution context dependency.

## Responsibilities

- **Symbol-isolated typed tokens:** Mint unique frozen `InjectionToken<TValue>` identities through `createToken` and expose 17 standard infrastructure ports via `PLATFORM_TOKENS`.
- **Static and runtime graph safety:** Detect missing bindings, circular dependencies, direct or transitive singleton-to-request-scoped captures, and optional singleton-to-transient or undeclared dependency violations.
- **Three-lifecycle resolution:** Manage `singleton`, `requestScoped`, and `transient` bindings, automatically evicting rejected promise factories from caches so transient startup failures do not poison future resolutions.
- **Stable request-scope lifetime:** Key request-scoped instances in a `WeakMap` by `frame.requestScopeKey ?? frame` so child frames created by `withSpan` or `withTransaction` share instances, and support explicit teardown through `disposeRequestScope`.
- **Hierarchical overrides and reverse disposal:** Support child containers via `createChild`, test overrides via `override`, frozen read-only execution via `freeze`, and bounded-timeout reverse-order shutdown via `dispose`.

## Usage

The example below creates a custom typed token, configures a strict `DiContainer`, binds a request-scoped repository with an async disposer, and freezes the validated graph before handling traffic.

```ts
import { createToken, DiContainer, PLATFORM_TOKENS } from "@voloux/server/di";
import { AmbientContextStore } from "@voloux/server/execution-context";

interface OrderRepository {
  readonly tenantId: string;
  close(): Promise<void>;
}

const ORDER_REPO = createToken<OrderRepository>("app.orderRepository");
const ambient = new AmbientContextStore();

const container = new DiContainer(ambient, {
  duplicateRegistrationPolicy: "error",
  enforceDeclaredDependencies: true,
  requireFrozenForResolve: true,
  disposalTimeoutMs: 5000,
});

container.register({
  token: PLATFORM_TOKENS.ambientContext,
  lifecycle: "singleton",
  factory: () => ambient,
});

container.register({
  token: ORDER_REPO,
  lifecycle: "requestScoped",
  dependencies: [PLATFORM_TOKENS.ambientContext],
  factory: (resolve) => {
    const tenant = resolve(PLATFORM_TOKENS.ambientContext).requireTenantId();
    if (!tenant.ok) {
      throw new Error(tenant.error.message);
    }
    return { tenantId: tenant.value, close: async () => undefined };
  },
  dispose: async (repo) => {
    await repo.close();
  },
});

container.freeze();
```

## Exports, Props, and Options

The subpath exports the container class, the token factory, the canonical platform token catalog, and eight TypeScript contract types.

### Runtime Exports

| Symbol            | Kind     | Role and Key Members                                                                                                                                                                                                                                 |
| :---------------- | :------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DiContainer`     | Class    | Container exposing `register`, `override`, `has`, `validateGraph`, `freeze`, `resolve`, `resolveAsync`, `tryResolve`, `createChild`, `disposeRequestScope`, `dispose`, `isFrozen`, and `isDisposed`.                                                 |
| `createToken`     | Function | Creates a frozen `InjectionToken<TValue>` with a unique `symbol` identifier; throws `TypeError` when `name` is blank.                                                                                                                                |
| `PLATFORM_TOKENS` | Constant | Frozen catalog of 17 platform tokens: `clock`, `idGenerator`, `ambientContext`, `database`, `transaction`, `cache`, `lock`, `broker`, `crypto`, `secrets`, `authz`, `bucket`, `search`, `transport`, `telemetry`, `auditLedger`, and `instrumentor`. |

_Source: `packages/server/src/di/index.ts`, `container/di_container.ts`, and `tokens/platform_tokens.ts`._

### Options, Bindings, and Types

| Type and Property                                                              | Type                                          | Default                     | Constraint or Behavior                                                                                                                        |
| :----------------------------------------------------------------------------- | :-------------------------------------------- | :-------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------- |
| `DiContainerOptions.duplicateRegistrationPolicy`                               | `"overwrite" \| "error"`                      | `"overwrite"`               | Controls whether re-registering an existing token replaces the binding or throws `Error`.                                                     |
| `DiContainerOptions.disallowSingletonTransientCapture`                         | `boolean`                                     | `false`                     | When `true`, rejects singleton-to-transient dependencies in `validateGraph` and `resolve`.                                                    |
| `DiContainerOptions.enforceDeclaredDependencies`                               | `boolean`                                     | `false`                     | When `true`, throws if a factory resolves a token omitted from `binding.dependencies`.                                                        |
| `DiContainerOptions.requireFrozenForResolve`                                   | `boolean`                                     | `false`                     | When `true`, `resolve`, `resolveAsync`, and `tryResolve` throw until `freeze()` completes.                                                    |
| `DiContainerOptions.disposalTimeoutMs`                                         | `number`                                      | `undefined`                 | Finite positive timeout per disposer (throws `RangeError` otherwise); unset disables timeout.                                                 |
| `DiContainerOptions.onDisposeError`                                            | `(tokenName: string, error: unknown) => void` | `undefined`                 | Reports per-binding disposal errors; when omitted, `dispose` and `disposeRequestScope` throw `AggregateError`.                                |
| `DiBinding<TValue>`                                                            | Interface                                     | Required on `register`      | Specifies `token`, `lifecycle` (`"singleton" \| "requestScoped" \| "transient"`), optional `dependencies`, `factory`, and optional `dispose`. |
| `DiLifecycle`                                                                  | Type union                                    | N/A                         | Controls retention: `"singleton"` per container, `"requestScoped"` per `requestScopeKey`, or `"transient"` per resolution.                    |
| `DiOverrideOptions<TValue>`                                                    | Interface                                     | `lifecycle: "singleton"`    | Optional `lifecycle`, `dependencies`, and `dispose` passed to `override(token, valueOrFactory, optionsOrDispose)`.                            |
| `DiGraphValidationResult`                                                      | Interface                                     | Returned by `validateGraph` | Contains `valid`, `errors`, and `topologicalOrder` across effective parent and own bindings.                                                  |
| `InjectionToken<TValue>` / `ModuleDescriptor<TInstance>` / `ResolveDeps<TMap>` | Types                                         | N/A                         | Phantom-typed token, module descriptor, and mapped dependency-resolution utility type.                                                        |

_Source: `packages/server/src/di/types/*.ts` and `container/di_container.ts`._

## Layout and Scoped Tests

The folder layout separates container mechanics, token registries, public types, and colocated unit tests.

- **`container/`:** Houses `DiContainer`, implementing graph validation, child inheritance, `WeakMap`-backed request scopes keyed by `requestScopeKey`, promise rejection eviction, and reverse-order disposal.
- **`tokens/`:** Contains `createToken` and the 17-entry `PLATFORM_TOKENS` registry.
- **`types/`:** Defines `DiBinding`, `DiContainerOptions`, `DiGraphValidationResult`, `DiLifecycle`, `DiOverrideOptions`, `InjectionToken`, `ModuleDescriptor`, and `ResolveDeps`.
- **`tests/`:** Contains the isolated unit suite in `di_container.test.ts` covering cycles, captive dependencies, child overrides, `disposeRequestScope`, disposal timeouts, and rejected async factories.

Build `@voloux/server` into `dist/` before executing the scoped test suite from the repository root:

```bash
pnpm --filter @voloux/server run build
node --test packages/server/src/di/tests/di_container.test.ts
```
