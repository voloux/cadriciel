[Voloux Documentation Hub](../README.md) / [Server Platform](./README.md) / Configuration and Operations

# Configuration, Post-Quantum Security, and Operations

Configure `@voloux/server` without hardcoding credentials or cloud endpoints, negotiate adapter capabilities before serving traffic, enforce post-quantum cryptography, and operate services safely through preflight, load shedding, and graceful shutdown.

## Layered Configuration and Typed Settings (`@voloux/server/config`)

`LayeredConfigLoader` merges six configuration sources in strict ascending precedence, rejects plaintext secrets in production, and hydrates strongly typed module settings before the process opens network ports.

### Six-Tier Precedence Hierarchy

Higher tiers override lower tiers recursively across nested objects. Secret values remain references (`secretRef("path")` or `"secret://path"`) until resolved through the active `SecretStorePort`.

| Tier        | Source Field (`LayeredConfigSources`) | Typical Origin                                                            |
| :---------- | :------------------------------------ | :------------------------------------------------------------------------ |
| 1 (Lowest)  | `defaults`                            | Platform secure defaults                                                  |
| 2           | `baseFile`                            | Versioned repository file (`platform.base.json`)                          |
| 3           | `envOverlay`                          | Environment-specific overlay (`platform.prod.json` or cloud config store) |
| 4           | `secretValues`                        | External secret manager values                                            |
| 5           | `envVars`                             | Process environment variables (`VOLOUX_*` mapped to nested paths)         |
| 6 (Highest) | `dynamicOverrides`                    | Signed control-plane runtime overrides                                    |

_Source: `packages/server/src/config/types/layered_config_sources.ts` and `packages/server/src/config/loaders/layered_config_loader.ts`._

When `environment === "production"`, `LayeredConfigLoader.load` scans `baseFile`, `envOverlay`, `envVars`, and `dynamicOverrides`—along with nested arrays and credentialed URLs—for sensitive key names (`password`, `secret`, `apikey`, `token`, or `privatekey`) and schema-tagged `.secret()` paths. Startup fails if any sensitive entry holds a plaintext value instead of a `secretRef` pointer.

### Declaring Typed Module Settings (`defineSettings`)

Modules declare typed configuration contracts once using the Schema Engine. The platform hydrates, validates, and redacts `.secret()` fields automatically without calling `process.env` inside business logic.

```ts
import { defineSettings, LayeredConfigLoader, schema } from "@voloux/server";

export const PayoutSettings = defineSettings("payouts", {
  dailyLimitCents: schema.int().min(1),
  partnerWebhookSecret: schema.string().secret(),
});

// Hydrate directly or register via `settings: [PayoutSettings]` in createPlatform / bootstrapPlatform
const hydrated = await LayeredConfigLoader.hydrateSettings(
  PayoutSettings,
  { payouts: { dailyLimitCents: 250_000, partnerWebhookSecret: "secret://payouts/webhook" } },
  secretStore,
);
```

### Atomic Hot Reload (`HotReloadPolicyStore`)

Structural bindings such as active adapters, TLS certificates, and root KMS keys freeze at boot. Operational thresholds hot-reload atomically through `runtime.policies` (`HotReloadPolicyStore`) without dropping active requests:

- **`getSnapshot()` and `version`:** Returns the frozen `HotReloadPolicies` object (`rateLimitMultiplier`, `circuitBreakerThreshold`, `defaultCacheTtlMs`, `logSampleRate`, `featureFlags`) and its monotonic revision counter.
- **`applyAtomicUpdate(patch)` and `tryApplyAtomicUpdate(patch)`:** Validates bounds, publishes a new frozen snapshot, isolates subscriber errors, and notifies listeners atomically. Passing `undefined` or `null` for a flag key removes that flag.
- **`rollback()`:** Restores the previous policy snapshot from history, increments `version`, and notifies subscribers.
- **`subscribe(listener)`:** Registers a policy change callback and returns an unsubscribe function.

## Zero-Hardcoding Bootstrap Versus Static Composition Root

`@voloux/server` supports two composition patterns depending on portability and tree-shaking objectives. Both paths enforce identical preflight checks and dependency injection validation.

### Zero-Hardcoding Cloud Bootstrap (`bootstrapPlatform`)

Use `bootstrapPlatform` when deploying one cloud-agnostic binary across AWS, GCP, Azure, Kubernetes, and local laptops. `WorkloadIdentityDetector.detect(env)` inspects standard workload environment markers automatically and hydrates adapters and settings from the cloud config document.

| Environment        | Detected Marker Variables                                                                                                                                                           | Native Auth Mechanism                          |
| :----------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------- |
| AWS                | `AWS_WEB_IDENTITY_TOKEN_FILE`, `AWS_CONTAINER_CREDENTIALS_RELATIVE_URI`, `AWS_CONTAINER_CREDENTIALS_FULL_URI`, `AWS_CONTAINER_AUTHORIZATION_TOKEN_FILE`, `AWS_LAMBDA_FUNCTION_NAME` | EKS Pod Identity, IRSA, IMDSv2, or Lambda Role |
| GCP                | `K_SERVICE`, `CLOUD_RUN_JOB`, `GCE_METADATA_HOST`, `GOOGLE_CLOUD_PROJECT` (ignored when `strictWorkloadMarkers: true`)                                                              | Workload Identity Federation or GCE Metadata   |
| Azure              | `AZURE_FEDERATED_TOKEN_FILE`, `MSI_ENDPOINT`, `IDENTITY_ENDPOINT`, `CONTAINER_APP_NAME`                                                                                             | AKS Workload Identity or Managed Identity      |
| Kubernetes / Vault | `VAULT_ADDR`, `KUBERNETES_SERVICE_HOST`                                                                                                                                             | Projected OIDC ServiceAccount or Vault Transit |
| Local              | Fallback when no non-empty cloud marker is set                                                                                                                                      | Developer CLI session or in-memory adapters    |

_Source: `packages/server/src/bootstrap/identity/workload_identity_detector.ts`._

```ts
import { bootstrapPlatform, standardAdapters } from "@voloux/server";

const { identity, runtime } = await bootstrapPlatform({
  serviceName: "ledger-api",
  requires: {
    database: ["acidTransactions", "savepoints"],
    cache: ["distributedLocks", "singleflight"],
    crypto: ["pqcKem", "pqcSigning"],
  },
  adapters: standardAdapters,
  settings: [PayoutSettings],
  repositories: [payoutRepo],
  internalServices: [ledgerInternal],
  services: [payoutService],
  controllers: [createPayoutController],
});

console.log(`Detected workload identity: ${identity.provider}`);
const started = await runtime.start();
if (!started.ok) {
  process.exit(1);
}
```

### Static Composition Root (`createPlatform`)

Use `createPlatform` when services wire concrete adapter types explicitly for minimal single-cloud bundles and compile-time capability assertions via `AssertCapabilities`.

```ts
import {
  createPlatform,
  httpTransport,
  kmsPqcCryptoProvider,
  natsBrokerAdapter,
  otlpTelemetry,
  postgresAdapter,
  secretRef,
  valkeyAdapter,
} from "@voloux/server";

export const platform = createPlatform({
  service: { name: "ledger-api", version: "2.4.0", environment: "production" },
  transport: httpTransport({
    port: 8443,
    http2: true,
    tls: {
      minVersion: "TLSv1.3",
      keyExchangeGroups: ["X25519MLKEM768", "SecP256r1MLKEM768", "X25519"],
      certRef: secretRef("tls/server-cert"),
      keyRef: secretRef("tls/server-key"),
    },
    limits: { maxBodyBytes: 1_048_576, maxHeaderBytes: 32_768, maxConcurrency: 2000 },
  }),
  database: postgresAdapter({
    primaryUrl: secretRef("db/primary-url"),
    replicaUrls: [secretRef("db/replica-1-url")],
    maxReplicaLagMs: 250,
    pool: { min: 10, max: 60, acquireTimeoutMs: 3000 },
    tls: { minVersion: "TLSv1.3", preferHybridPqc: true },
    migrations: { verifyChecksumsOnBoot: true, blockOnDrift: true },
    authMode: "iam",
  }),
  cache: valkeyAdapter({
    nodes: [secretRef("cache/cluster-endpoint")],
    tls: { minVersion: "TLSv1.3", preferHybridPqc: true },
    singleflight: true,
    ttlJitterPercent: 10,
  }),
  broker: natsBrokerAdapter({
    servers: [secretRef("broker/nats-url")],
    outboxRelay: { pollIntervalMs: 50, batchSize: 200, maxAttempts: 8 },
  }),
  crypto: kmsPqcCryptoProvider({
    kmsBackend: "aws-kms",
    rootKeyId: secretRef("kms/root-kek-id"),
    mode: "pqc-preferred",
    profiles: {
      tokenSigning: { algorithm: "ML-DSA-65", opaqueFallbackThresholdBytes: 4096 },
      auditSigning: { algorithm: "SLH-DSA-SHA2-128s" },
      fieldEncryption: { kem: "ML-KEM-768", cipher: "AES-256-GCM", rotationDays: 90 },
    },
  }),
  resilience: { eventLoopLagSheddingMs: 100, gracefulShutdownTimeoutMs: 25_000 },
  telemetry: otlpTelemetry({ endpoint: "https://otlp.internal:4318", sampleRate: 0.1 }),
  controllers: [createPayoutController],
});
```

Choose `bootstrapPlatform` for multi-cloud portability and zero-code environment swaps; choose `createPlatform` only when compile-time tree-shaking of unused adapter code is the primary constraint.

### Capability Negotiation

Every Layer 6 adapter exports a frozen `capabilities` manifest (`acidTransactions`, `savepoints`, `advisoryLocks`, `distributedLocks`, `singleflight`, `pqcKem`, `pqcSigning`, `fullTextSearch`, `vectorSearch`, `atomicIncrements`, `ttlNative`, `streaming`). `CapabilityNegotiator.verify` checks every declared `requires` entry plus every repository's and service's `requiredCapabilities` during preflight, failing fast with actionable diagnostics when a swapped adapter lacks a needed feature.

## Post-Quantum Cryptography and Crypto-Agility (`@voloux/server/crypto`)

Application code never imports `node:crypto` or hardcodes algorithm names. All operations call named security profiles (`tokenSigning`, `auditSigning`, `fieldEncryption`, `blindIndex`) on `CryptoProviderPort`, enabling algorithm transitions through configuration alone.

### Runtime Inspection and Security Modes

Call `PqcRuntimeInspector.inspect()` (or run `npx voloux-server audit runtime`) to inspect native OpenSSL 3.5 post-quantum primitives. Every `kmsPqcCryptoProvider` supports three declarative modes:

- **`hybrid`:** Combines classical and post-quantum protection during migration windows.
- **`pqc-preferred`:** Uses native NIST FIPS 203 (`ML-KEM-768`), FIPS 204 (`ML-DSA-65`), and FIPS 205 (`SLH-DSA-SHA2-128s`) primitives when available, permitting the audited Node.js 22 shim only when callers enable `allowNode22Shim: true`.
- **`pqc-only`:** Requires native OpenSSL 3.5 post-quantum primitives and blocks startup if the runtime requires a shim.

### Hybrid TLS 1.3 Policy Validation

All ingress servers and Layer 6 adapters require `minVersion: "TLSv1.3"` and prefer `X25519MLKEM768` or `SecP256r1MLKEM768` hybrid key exchange. Because an `X25519MLKEM768` ClientHello adds 1,216 bytes, `PqcRuntimeInspector.validateTlsPolicy` rejects legacy classical-only `ecdhCurve` overrides that silently disable OpenSSL 3.5 hybrid negotiation.

### Versioned Envelope Encryption, Rotation, and Tokens

`NodePqcCryptoAdapter` and `InMemoryPqcCryptoAdapter` implement full envelope encryption, searchable blind indexes, and RFC 9964 tokens:

- **Versioned ciphertexts (`EnvelopeCipher`):** Every ciphertext embeds a self-describing binary header (`version`, `suiteId`, `keyId`, `wrappedDek`, `nonce`, `authTag`) and caches unwrapped data encryption keys in memory for sub-0.3 ms p95 operations.
- **Zero-downtime rotation:** Call `await crypto.rotateKey("fieldEncryption")` to activate a new key version while retaining historical keys for decryption. Background workers call `await crypto.reEncryptIfStale("fieldEncryption", envelope, aad)` to re-wrap older ciphertexts online.
- **RFC 9964 tokens and opaque fallback (`PqcTokenCodec`):** Signs JWT claims with `ML-DSA-65`. Because post-quantum signatures span 2,420–4,627 bytes, tokens exceeding `opaqueFallbackThresholdBytes` (default `4096`) automatically store claims in Layer 5/6 cache and return a compact `opaque-reference` bearer token.

## Preflight, Load Shedding, and Graceful Shutdown (`@voloux/server/bootstrap`)

`PlatformRuntime` enforces bounded startup, overload protection, and zero-drop rolling restarts automatically.

### Five-Step Boot Preflight (`PreflightPipeline`)

Calling `await runtime.start()` executes five ordered checks before binding listening sockets or marking `/readyz` healthy:

1. **Configuration and secrets:** Validates merged configuration and confirms every `SecretRef` resolves.
2. **Runtime and OpenSSL audit:** Verifies Node.js version, OpenSSL 3.5 support, and TLS hybrid key-exchange policy.
3. **DI graph and capabilities:** Confirms an acyclic dependency graph with zero captive scopes and verifies all adapter capability requirements.
4. **Connectivity and schema checksums:** Pings database, cache, and broker endpoints. Also runs `verifySchemaChecksums` against `expectedMigrations` to block startup on schema drift.
5. **Cryptographic self-test:** Executes a live wrap/unwrap and sign/verify round-trip through `CryptoProviderPort`.

### Event-Loop Lag Shedding and Graceful Shutdown

`EventLoopLagMonitor` monitors Node.js event-loop delay continuously using `monitorEventLoopDelay`. When p99 lag exceeds `resilience.eventLoopLagSheddingMs` (default `100` ms), `ControllerExecutionPipeline` sheds requests immediately with HTTP `503 Service Unavailable` and a jittered `Retry-After` header while preserving `/livez` probes.

Calling `await runtime.stop()` (or receiving `SIGINT`/`SIGTERM` via `GracefulShutdownCoordinator`) runs five ordered drain stages bounded by `resilience.gracefulShutdownTimeoutMs` (default `25_000` ms):

1. Flip `/readyz` to HTTP `503` while keeping `/livez` active.
2. Stop accepting new ingress connections and close active WebSocket streams with code `1001`.
3. Pause queue and outbox consumers while in-flight handlers finish.
4. Await active requests inside the grace window before canceling remaining `AbortSignal` handles.
5. Flush telemetry buffers and run DI `dispose()` hooks in strict reverse topological order.

## Failure-Mode and Edge-Case Handling Matrix

The runtime handles ten high-risk distributed failure scenarios deterministically without per-route boilerplate.

| Failure Scenario             | Trigger Condition                                                     | HTTP Status / Fault Code               | Deterministic Platform Action                                                                |
| :--------------------------- | :-------------------------------------------------------------------- | :------------------------------------- | :------------------------------------------------------------------------------------------- |
| Idempotency payload mismatch | Existing `Idempotency-Key` reused with a differing SHA-256 input hash | `409` / `IDEMPOTENCY_PAYLOAD_MISMATCH` | Reject at Layer 2; never re-execute Layer 3                                                  |
| Concurrent in-flight retry   | Duplicate `Idempotency-Key` arrives while the first call is running   | `409` / `IDEMPOTENCY_IN_FLIGHT`        | Wait up to `waitForInFlightMs`, then return retryable conflict with `Retry-After`            |
| Split-brain distributed lock | Worker stalls past lock lease while a second worker acquires the lock | `409` / `STALE_FENCING_TOKEN`          | Reject stale Layer 5/6 writes whose `fencingToken` is less than or equal to the latest token |
| Hot-key cache stampede       | Concurrent requests miss one expired cache key                        | `200` (collapsed)                      | `SingleflightGroup` executes one database query and fans out the result with jittered TTL    |
| Rolled-back cache pollution  | Mutation fails inside `tx.run` after updating state                   | Rolled-back `Err`                      | Defer cache invalidation to post-commit hooks; rollback discards queued mutations            |
| Outbox poison pill           | Failing broker message reaches `maxAttempts`                          | DLQ routed                             | Route message with failure metadata to dead-letter queue and advance relay cleanly           |
| Missing tenant context       | Tenant-scoped repository called without `tenantId` in ambient context | `401` / `MISSING_TENANT_CONTEXT`       | Abort before query compilation with `AuthorizationFault`                                     |
| Database schema drift        | Live schema checksum diverges from `expectedMigrations`               | Preflight exit `1`                     | Block boot before opening ports or marking `/readyz` ready                                   |
| Replica lag violation        | Replica lag exceeds `maxReplicaLagMs` during `readYourWrites`         | `200` (rerouted)                       | Route read transparently to the primary node                                                 |
| PII in unhandled exception   | Driver throws raw string containing an IBAN or JWT                    | `500` / `INTERNAL_ERROR`               | Trap exception, redact with `SchemaRedactor`, and return sanitized `InternalFault`           |

_Source: `packages/server/src/` runtime pipeline, persistence layer, and `packages/server/tests/six_layer_end_to_end.test.ts`._

## CLI Reference (`voloux-server`)

Invoke the bundled binary with `npx voloux-server <command>` or programmatically through `ServerCliRunner.run(args)` from `@voloux/server/cli`.

| Command                                                                                          | Exit Codes                                     | Output                                                                                                 |
| :----------------------------------------------------------------------------------------------- | :--------------------------------------------- | :----------------------------------------------------------------------------------------------------- |
| `voloux-server help` / `--help` / `--version`                                                    | `0`                                            | Usage summary or package version                                                                       |
| `voloux-server audit runtime [--format json\|text] [--strict]`                                   | `0` (pass), `1` (strict failure), or `2` (CLI) | `PqcRuntimeReport` (Node.js version, OpenSSL version, native ML-KEM/ML-DSA/SLH-DSA flags, shim status) |
| `voloux-server audit boundaries [srcDir] [--format json\|text] [--exclude <path>]`               | `0` (pass), `1` (violations), or `2` (CLI)     | `BoundaryAuditReport` verifying unidirectional layer import rules                                      |
| `voloux-server audit native [srcDir] [--format json\|text] [--max-sites <n>] [--exclude <path>]` | `0` (pass), `1` (over budget), or `2` (CLI)    | `NativeAuditReport` listing every `withNative` escape hatch grouped by vendor                          |

_Source: `packages/server/src/cli/cli-commands/server_cli_runner.ts`._
