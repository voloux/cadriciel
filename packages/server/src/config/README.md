# Configuration and Capability Negotiation

The `@voloux/server/config` subpath provides six-tier layered configuration loading, typed dependency-injected settings definitions, atomic hot-reloadable operational policies, and startup adapter capability negotiation. This element targets the Node.js runtime at the service composition root and prevents plaintext secrets from entering production configurations.

## Responsibilities

- **Six-tier configuration merging:** Combines `defaults`, `baseFile`, `envOverlay`, `secretValues`, coerced `envVars`, and `dynamicOverrides` in ascending precedence while stripping prototype-pollution keys (`__proto__`, `constructor`, `prototype`).
- **Production secret enforcement:** Blocks plaintext secret keys, bare `secret://` strings, and credentialed URLs in production unless explicitly allowlisted or expressed via `secretRef`, `secret://`, or `iam-token://`.
- **Concurrent secret hydration:** Resolves `SecretRef` markers and `secret://` strings through `SecretStorePort`, deep-freezes merged output, and hydrates schema-validated namespaces via `defineSettings`.
- **Atomic operational policies:** Stores validated runtime policy snapshots in `HotReloadPolicyStore` with version counters, subscriber notifications, isolated listener error reporting, and stack-based rollback.
- **Adapter capability verification:** Validates required and preferred adapter capabilities at both platform and module levels via `CapabilityNegotiator` and compile-time `AssertCapabilities`.

## Usage

```ts
import {
  CapabilityNegotiator,
  HotReloadPolicyStore,
  LayeredConfigLoader,
  defineSettings,
  secretRef,
} from "@voloux/server/config";
import { InMemoryDatabaseAdapter, InMemorySecretsAdapter } from "@voloux/server/database-cache";
import { schema } from "@voloux/server/schema-engine";

const billingSettings = defineSettings("billing", {
  webhookUrl: schema.string().url(),
  signingKey: schema.string().secret(),
  timeoutMs: schema.integer().min(100),
});

const secrets = new InMemorySecretsAdapter({ "billing/signing-key": "whsec_live_123" });
const loaded = await LayeredConfigLoader.load(
  {
    environment: "production",
    defaults: { billing: { webhookUrl: "https://hooks.example.com", timeoutMs: 3000 } },
    envOverlay: { billing: { signingKey: secretRef("billing/signing-key") } },
    envVars: { APP_billing__timeoutMs: "5000" },
  },
  secrets,
  { envPrefix: "APP_", envSeparator: "__" },
);

if (loaded.ok) {
  const hydrated = await LayeredConfigLoader.hydrateSettings(
    billingSettings,
    loaded.value,
    secrets,
  );
  const policies = new HotReloadPolicyStore({ logSampleRate: 0.25 });
  policies.tryApplyAtomicUpdate({ rateLimitMultiplier: 1.5, featureFlags: { fastPath: true } });

  const database = new InMemoryDatabaseAdapter();
  const report = CapabilityNegotiator.verify({
    adapters: { database },
    requires: { database: ["acidTransactions", "savepoints"] },
  });
  console.log(hydrated.ok, policies.version, report.satisfied);
}
```

## Exports, Props, and Options

The subpath exports five runtime entrypoints alongside 11 configuration, policy, and capability types.

### Runtime Builders, Loaders, and Negotiators

| Export                 | Kind     | Signature / Inputs                                                                                          | Defaults and Constraints                                                                                             |
| :--------------------- | :------- | :---------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------- |
| `defineSettings`       | Function | `(namespace, shape) => SettingsDefinition<TShape>`                                                          | Throws `TypeError` when `namespace` is blank or contains whitespace; binds singleton DI token `settings.<namespace>` |
| `secretRef`            | Function | `(secretPath) => SecretRef`                                                                                 | Trims `secretPath`; throws `TypeError` on empty input; emits frozen `{ __secretRef: true, secretPath }`              |
| `LayeredConfigLoader`  | Class    | `load(sources, secretStore?, options?)`, `hydrateSettings(def, merged, secretStore?)`, `isSecretRef(value)` | Six-tier deep merge; scans four non-secret tiers in `production`; returns deep-frozen `Result`                       |
| `HotReloadPolicyStore` | Class    | `new HotReloadPolicyStore(initial?, { onListenerError? })`                                                  | Exposes `version`, `getSnapshot`, `applyAtomicUpdate`, `tryApplyAtomicUpdate`, `rollback`, `subscribe`               |
| `CapabilityNegotiator` | Class    | `verify({ adapters, requires, preferred?, moduleRequirements? })`                                           | Deduplicates diagnostics, warnings, and `CapabilityViolation` entries; returns `CapabilityVerificationReport`        |

_Source: `packages/server/src/config/index.ts`, `builders/`, `loaders/`, and `negotiation/`._

### Configuration and Policy Options

| Type / Property            | Field                                                                               | Type                                                   | Default / Constraint                                                                              |
| :------------------------- | :---------------------------------------------------------------------------------- | :----------------------------------------------------- | :------------------------------------------------------------------------------------------------ |
| `LayeredConfigSources`     | `environment`                                                                       | `"development" \| "staging" \| "production" \| "test"` | Required; `"production"` activates plaintext secret scanning                                      |
| `LayeredConfigSources`     | `defaults`, `baseFile`, `envOverlay`, `secretValues`, `envVars`, `dynamicOverrides` | Optional tier records                                  | Merged in listed order from lowest to highest precedence                                          |
| `LayeredConfigLoadOptions` | `envPrefix`, `envSeparator`, `envKeyNormalizer`, `allowlistedKeys`                  | Optional filter, delimiter, mapper, allowlist          | `envSeparator` defaults to `"__"`; `envVars` coerces booleans, safe integers, and finite decimals |
| `HotReloadPolicies`        | `rateLimitMultiplier`                                                               | `number`                                               | Default `1`; must be finite and greater than `0`                                                  |
| `HotReloadPolicies`        | `circuitBreakerThreshold`                                                           | `number`                                               | Default `5`; must be finite and at least `1`                                                      |
| `HotReloadPolicies`        | `defaultCacheTtlMs`                                                                 | `number`                                               | Default `60000`; must be finite and at least `0`                                                  |
| `HotReloadPolicies`        | `logSampleRate`                                                                     | `number`                                               | Default `0.1`; must be finite within `0`–`1` inclusive                                            |
| `HotReloadPolicies`        | `featureFlags`                                                                      | `Readonly<Record<string, boolean>>`                    | Default `{}`; patching a flag with `null` or `undefined` deletes that key                         |
| `AssertCapabilities`       | `<TProvided, TRequired>`                                                            | Type utility                                           | Maps unsupported required capabilities to `never` at compile time                                 |

_Source: `packages/server/src/config/types/` and `packages/server/src/config/negotiation/assert_capabilities.ts`._

Additional exported types include `AnySettingsDefinition`, `CapabilityRequirementMap`, `CapabilityVerificationReport`, `CapabilityViolation`, `HotReloadPolicyPatch`, `SecretRef`, and `SettingsDefinition`.

## Layout and Scoped Tests

- **`builders/`:** Declares `defineSettings` and `secretRef` factories.
- **`loaders/`:** Implements `LayeredConfigLoader` and `HotReloadPolicyStore`.
- **`negotiation/`:** Implements `CapabilityNegotiator` and the compile-time `AssertCapabilities` type helper.
- **`types/`:** Houses ten readonly interface and type modules for sources, policies, settings, and capability reports.
- **`tests/`:** Contains the isolated configuration test suite covering six-tier merging, production secret guards, policy rollback, and capability checks.

Building `@voloux/server` precedes running the scoped test suite directly with Node.js:

```bash
pnpm --filter @voloux/server run build
node --test packages/server/src/config/tests/config.test.ts
```
