# Layer 4: Internal Service and Domain Boundary

The `@voloux/server/internal-service` subpath implements Layer 4—the caller-agnostic domain boundary of `@voloux/server`—housing reusable business rules, entity-level authorization, declarative audit recording, and distributed lock coordination with fencing tokens. Every internal service executes in the Node.js runtime and depends strictly downward on Domain primitives, Layer 5 persistence descriptors, Ports, and shared substrates. This boundary maintains zero awareness of transport protocols or transfer objects.

## Responsibilities

- **Caller-agnostic service definition:** Registers singleton `internal-service` descriptors with dependency injection tokens, capability declarations, wired runtime helpers, and optional `BoundaryInstrumentor` tracing.
- **Declarative method auditing:** Records redacted post-execution audit entries for configured `auditMethods`, extracting entity identifiers automatically or through a custom callback and supporting optional error auditing and fail-closed audit enforcement.
- **Entity-level authorization:** Evaluates default-deny entity authorization policies with mandatory actor checks, strict cross-tenant field matching, exact and wildcard rule resolution, explicit deny precedence, and fail-closed predicate exception handling.
- **Distributed concurrency control:** Acquires tenant-optional distributed locks with validated options, deadline-aware exponential backoff retry, background lease renewal, ambient `fencingToken` binding, lock-lost abort signaling, and guaranteed release cleanup.

## Usage

```ts
import {
  defineInternalService,
  DistributedLockManager,
  InMemoryEntityAuthorization,
} from "@voloux/server/internal-service";
import { err, ok } from "@voloux/server/result-pipeline";

export const entityAuthz = new InMemoryEntityAuthorization({
  defaultEffect: "deny",
  enforceTenantMatch: true,
  tenantField: "tenantId",
  requireAuthenticatedActor: true,
  exposeEntityInError: false,
});

entityAuthz.registerRule(
  "ledger",
  "debit",
  ({ actor }) => actor?.roles.includes("treasury") === true,
);
entityAuthz.registerDenyRule(
  "ledger",
  "*",
  ({ resource }) =>
    typeof resource === "object" &&
    resource !== null &&
    "frozen" in resource &&
    resource.frozen === true,
);

export const ledgerInternalService = defineInternalService({
  name: "ledger",
  inject: { ledgerRepo: ledgerRepositoryDescriptor },
  requiredCapabilities: ["distributed-locks"],
  auditMethods: ["debitAccount"],
  auditOptions: { auditOnError: false, failOnAuditError: true, redactPayload: true },
  methods: ({ deps, locks, authz, ambientContext }) => ({
    debitAccount: async (cmd: { readonly id: string; readonly amountCents: number }) =>
      locks.withLock(
        `account:${cmd.id}`,
        { tenantScoped: true, ttlMs: 5000, acquireTimeoutMs: 1500, jitter: true },
        async (_lock, lockSignal) => {
          const frame = ambientContext.getCurrent();
          const accountRes = await deps.ledgerRepo.findById(cmd.id);
          if (!accountRes.ok) {
            return accountRes;
          }
          const allowed = await authz.authorize({
            actor: frame?.actor ?? null,
            tenantId: frame?.tenantId ?? null,
            action: "debit",
            entityType: "ledger",
            entityId: cmd.id,
            resource: accountRes.value,
          });
          if (!allowed.ok) {
            return err(allowed.error);
          }
          if (lockSignal.aborted) {
            return err("LOCK_LOST" as const);
          }
          return ok({ id: cmd.id, debited: cmd.amountCents });
        },
      ),
  }),
});

export function createLockManager(
  deps: ConstructorParameters<typeof DistributedLockManager>[0],
): DistributedLockManager {
  return new DistributedLockManager(deps);
}
```

## Exports, Props, and Options

The subpath exports three runtime builders and classes plus 10 TypeScript interfaces and function types.

| Export                        | Kind     | Key Options and Defaults                                                                                                                                                                                                                                                                                                                                                              | Constraints and Behavior                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| :---------------------------- | :------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `defineInternalService`       | Function | `InternalServiceConfig`: `name`, `inject`, `requiredCapabilities` (`[]`), `auditMethods` (`[]`), `auditOptions` (`auditOnError: false`, `failOnAuditError: false`, `redactPayload: true`, optional `extractEntityId`), `methods`                                                                                                                                                      | Throws `Error` if `name` is empty; produces a frozen singleton `InternalServiceDescriptor` with `layer: "internal-service"` and token `internalService.<name>`; wraps callable methods as async with optional tracing and schema-redacted audit logging                                                                                                                                                                                                                        |
| `InMemoryEntityAuthorization` | Class    | `InMemoryEntityAuthorizationOptions`: `defaultEffect` (`"deny"`), `enforceTenantMatch` (`true`), `tenantField` (`"tenantId"`), `requireAuthenticatedActor` (`true`), `exposeEntityInError` (`false`)                                                                                                                                                                                  | Implements `EntityAuthorizationPort`; enforces cross-tenant matching while blocking prototype keys (`__proto__`, `constructor`, `prototype`); evaluates exact and wildcard rules (`(entity, action)`, `(entity, "*")`, `("*", action)`, `("*", "*")`); deny rules override allow rules; any thrown predicate fails closed with `ENTITY_ACCESS_DENIED`                                                                                                                          |
| `DistributedLockManager`      | Class    | `DistributedLockManagerOptions` (`lockPort`, `ambientContext`, `clock`, `ids`, `defaults`); `DistributedLockOptions`: `ttlMs` (`5000`), `renewIntervalMs` (`Math.floor(ttlMs / 2)` for `ttlMs >= 2`), `acquireTimeoutMs` (`2000`), `retryDelayMs` (`20`), `retryBackoffMultiplier` (`2`), `maxRetryDelayMs` (`max(retryDelayMs, 1000)`), `jitter` (`false`), `tenantScoped` (`false`) | Validates options upfront with `validationFault`; prefixes keys as `tenant:<tenantId>:<resourceKey>` when `tenantScoped` is true; aborts acquisition on ambient deadline (`DEADLINE_EXCEEDED`), caller signal (`LOCK_ACQUIRE_ABORTED`), or timeout (`LOCK_CONTENTION_TIMEOUT`); renews leases in background, aborts `lock.signal` and invokes `onLockLost` on lease loss, binds `fencingToken` into ambient context, and awaits pending renewals before releasing in `finally` |

_Source: `packages/server/src/internal-service/index.ts`, `builders/define_internal_service.ts`, `authorization/in_memory_entity_authorization.ts`, and `concurrency/distributed_lock_manager.ts`._

| Exported Type                        | Purpose and Key Fields                                                                                                                                           |
| :----------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DistributedLockManagerOptions`      | Constructor configuration accepting `lockPort`, `ambientContext`, `clock`, `ids`, and optional `defaults`                                                        |
| `DistributedLockOptions`             | Per-lock timing, backoff, `jitter`, `random`, `signal`, `tenantScoped`, `onLockLost`, `onRenewError`, and `onReleaseError` options                               |
| `EntityAuthorizationPredicate`       | Synchronous or asynchronous predicate `(input) => Promise<boolean> \| boolean` receiving `actor`, `tenantId`, `action`, `entityType`, `entityId`, and `resource` |
| `EntityAuthorizationRuleOptions`     | Rule registration option specifying `effect` (`"allow"` default or `"deny"`)                                                                                     |
| `InMemoryEntityAuthorizationOptions` | Constructor options for default effect, tenant matching, tenant field name, actor requirement, and error redaction                                               |
| `InternalServiceAuditOptions`        | Declarative audit tuning for `auditOnError`, `failOnAuditError`, `extractEntityId`, and `redactPayload`                                                          |
| `InternalServiceConfig`              | Builder configuration containing `name`, `inject`, `requiredCapabilities`, `auditMethods`, `auditOptions`, and `methods(ctx)`                                    |
| `InternalServiceContext`             | Runtime context injected into `methods`, exposing `deps`, `locks`, `authz`, `ambientContext`, `clock`, `ids`, and `audit`                                        |
| `InternalServiceDescriptor`          | Singleton descriptor extending `ModuleDescriptor` with `layer: "internal-service"`, `dependencies`, `requiredCapabilities`, and `createInstance`                 |
| `InternalServiceRuntimeDeps`         | Infrastructure dependencies wired by the composition root (`lockPort`, `authz`, `ambientContext`, `clock`, `ids`, `audit`, and optional `instrumentor`)          |

_Source: `packages/server/src/internal-service/types/*.ts`._

## Layout and Scoped Tests

The `packages/server/src/internal-service/` directory organizes Layer 4 components into six subfolders:

- **`authorization/`:** Contains `in_memory_entity_authorization.ts` for default-deny, tenant-isolated entity policy evaluation.
- **`builders/`:** Contains `define_internal_service.ts` for constructing audited and traced internal-service descriptors.
- **`concurrency/`:** Contains `distributed_lock_manager.ts` for deadline-aware lock acquisition, lease renewal, and fencing-token propagation.
- **`guards/`:** Contains internal runtime type guards (`is_callable.ts` and `is_result_like.ts`) supporting wrapper instrumentation.
- **`types/`:** Declares all exported Layer 4 configuration, option, context, predicate, and descriptor types.
- **`tests/`:** Holds the colocated Layer 4 unit suite (`internal_service.test.ts`).

Build `@voloux/server` before executing the scoped test suite so compiled `dist/` imports stay current:

```bash
pnpm --filter @voloux/server run build
node --test packages/server/src/internal-service/tests/internal_service.test.ts
```
