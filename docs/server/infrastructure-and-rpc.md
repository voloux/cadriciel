[Voloux Documentation Hub](../README.md) / [Server Platform](./README.md) / Infrastructure and RPC

# Cloud-Agnostic Infrastructure and Typed RPC Clients

Declare cloud-agnostic databases, caches, buckets, queues, topics, schedules, search indices, workflows, cryptographic keys, and secrets without vendor SDKs. Compile Layer 1 contracts into standalone zero-Node TypeScript RPC clients.

## Cloud-Agnostic Resource Primitives (`@voloux/server/infrastructure`)

Application modules declare infrastructure requirements using intent parameters such as durability, retention, encryption profile, and ordering. Environment-specific cloud mapping profiles resolve those intents to concrete cloud services during provisioning.

### Universal Resource Inventory

Ten built-in resource primitives plus `defineCustomResourcePort` cover standard enterprise infrastructure without binding application code to a single cloud vendor.

| Primitive                             | Key Intent Options                                                                    | AWS Target              | GCP Target                      | Azure Target          | Kubernetes / Local          |
| :------------------------------------ | :------------------------------------------------------------------------------------ | :---------------------- | :------------------------------ | :-------------------- | :-------------------------- |
| `defineDatabase(name, cfg)`           | `engineClass`, `requiredCapabilities`, `replicas`, `backupRetentionDays`              | RDS / Aurora / DynamoDB | Cloud SQL / AlloyDB / Firestore | Azure SQL / Cosmos DB | CloudNativePG / In-Memory   |
| `defineCache(name, cfg)`              | `evictionPolicy`, `clustered`, `distributedLocks`                                     | ElastiCache (Valkey)    | Memorystore (Valkey)            | Azure Managed Redis   | Valkey Operator / In-Memory |
| `defineBucket(name, cfg)`             | `versioning`, `encryption`, `lifecycle`, `maxObjectBytes`                             | Amazon S3               | Cloud Storage                   | Azure Blob Storage    | MinIO / In-Memory           |
| `defineQueue(name, cfg)`              | `fifo`, `visibilityTimeoutSeconds`, `maxAttempts`, `deadLetterQueue`, `payloadSchema` | Amazon SQS              | Cloud Tasks / Pub/Sub           | Service Bus Queues    | NATS JetStream / In-Memory  |
| `defineTopic(name, cfg)`              | `ordering`, `retentionHours`, `schema`                                                | SNS + SQS / MSK         | Cloud Pub/Sub                   | Event Hubs            | Kafka / NATS / In-Memory    |
| `defineCron(name, cfg)`               | `schedule`, `timezone`, `overlapPolicy`, `timeoutSeconds`                             | EventBridge Scheduler   | Cloud Scheduler                 | Container Apps Jobs   | CronJob / Test Ticker       |
| `defineSearchIndex(name, cfg)`        | `analyzers`, `vectorDimensions`, `consistency`                                        | OpenSearch              | Vertex / Elasticsearch          | Azure AI Search       | OpenSearch / In-Memory      |
| `defineWorkflow(name, cfg)`           | `durableState`, `maxDurationSeconds`, `compensationTimeoutSeconds`                    | Step Functions          | Cloud Workflows                 | Durable Functions     | Temporal / In-Memory        |
| `defineCryptoKey(name, cfg)`          | `suite`, `rotationDays`, `hsmBacked`                                                  | AWS KMS / CloudHSM      | Cloud KMS / HSM                 | Key Vault HSM         | Vault Transit / In-Memory   |
| `defineSecret(name, cfg)`             | `rotationDays`, `classification` (`"secret" \| "pii"`)                                | Secrets Manager         | Secret Manager                  | Key Vault Secrets     | Vault KV / Local Profile    |
| `defineCustomResourcePort(name, cfg)` | Arbitrary typed config object (`kind: "custom"`)                                      | Profile mapped          | Profile mapped                  | Profile mapped        | Profile mapped              |

_Source: `packages/server/src/infrastructure/primitives/*.ts` and `packages/server/src/infrastructure/provisioners/*.ts`._

### Declaring Resources and Least-Privilege Grants

Every `ResourceDefinition` exposes `.grant(...actions)`, which accepts typed `ResourceAction` literals (`"read"`, `"write"`, `"delete"`, `"publish"`, `"subscribe"`, `"enqueue"`, `"consume"`, `"encrypt"`, `"decrypt"`, `"sign"`, `"verify"`, `"invoke"`, `"admin"`). `TopologyCompiler.extract` turns declared resources and grants into a deterministic `TopologyManifest` with exact least-privilege IAM policies.

```ts
import {
  defineBucket,
  defineCloudMappingProfile,
  defineCron,
  defineQueue,
  defineTopic,
  DockerComposeProvisionerDriver,
  KubernetesProvisionerDriver,
  OpenTofuProvisionerDriver,
  schema,
  TopologyCompiler,
} from "@voloux/server";

export const InvoiceBucket = defineBucket("invoices", {
  versioning: true,
  encryption: { profile: "fieldEncryption" },
  lifecycle: { deleteAfterDays: 2555 },
  maxObjectBytes: 25 * 1024 * 1024,
});

export const PayoutEventsTopic = defineTopic("payout-events", {
  ordering: "per-key",
  retentionHours: 168,
  schema: schema.object({
    payoutId: schema.uuid(),
    accountId: schema.uuid(),
    amountCents: schema.int().min(1),
  }),
});

export const SettlementQueue = defineQueue("settlement-jobs", {
  fifo: true,
  maxAttempts: 5,
  deadLetterQueue: true,
  payloadSchema: schema.object({ payoutId: schema.uuid() }),
});

export const DailyReconCron = defineCron("daily-reconciliation", {
  schedule: "0 2 * * *",
  timezone: "UTC",
  overlapPolicy: "forbid",
  timeoutSeconds: 600,
});

const manifest = TopologyCompiler.extract({
  serviceName: "ledger-api",
  resources: [InvoiceBucket, PayoutEventsTopic, SettlementQueue, DailyReconCron],
  grants: [
    { principal: "billing-service", grant: InvoiceBucket.grant("read", "write") },
    { principal: "billing-service", grant: PayoutEventsTopic.grant("publish") },
    { principal: "settlement-worker", grant: SettlementQueue.grant("consume") },
  ],
});
```

### Cloud Mapping Profiles and Provisioner Drivers

Keep vendor-specific tuning parameters inside environment profiles via `defineCloudMappingProfile` using `resourceOverrides` keyed by logical resource name. Compile the manifest through any `ProvisionerDriver` to emit deployable templates and a SHA-256 signed `RuntimeBindingManifest`.

```ts
const awsProdProfile = defineCloudMappingProfile({
  name: "aws-prod",
  cloud: "aws",
  region: "us-east-1",
  environment: "production",
  tags: { costCenter: "core-payments" },
  resourceOverrides: { invoices: { objectLockMode: "COMPLIANCE" } },
});

const tofu = new OpenTofuProvisionerDriver().compile(manifest, awsProdProfile);
const k8s = new KubernetesProvisionerDriver().compile(manifest, awsProdProfile);
const compose = new DockerComposeProvisionerDriver().compile(manifest, awsProdProfile);

console.log(Object.keys(tofu.files), tofu.bindingManifest.signatureSha256);
console.log(Object.keys(k8s.files), Object.keys(compose.files));
```

### Static Architecture and Escape-Hatch Auditors

Run `ArchitectureBoundaryAuditor` and `NativeEscapeHatchAuditor` in CI (or through `voloux-server audit boundaries` and `voloux-server audit native`) to block upward layer imports and track every `store.withNative` call site by vendor before cloud migrations.

```ts
import { ArchitectureBoundaryAuditor, NativeEscapeHatchAuditor } from "@voloux/server";

const boundaryReport = await ArchitectureBoundaryAuditor.auditSrcDirectory("src");
const nativeReport = await NativeEscapeHatchAuditor.scanDirectory("src");
```

## Typed RPC Client Compiler and Runtime (`@voloux/server/rpc-client`, `@voloux/server/rpc-runtime`)

Generate standalone, zero-Node TypeScript client packages directly from Layer 1 service catalogs. Consuming browser, React Native, edge, and backend apps call `await client.operation(params)` with full autocomplete, exported DTO interfaces, and discriminated error unions.

### Grouping Contracts Into a Service Catalog

Annotate reusable response objects with `schema.named("UserDto", ...)` so the compiler exports named TypeScript interfaces rather than anonymous inline objects. Server-only annotations such as `.encrypted()`, `.blindIndexed()`, `.pii()`, and `.secret()` strip cleanly from emitted client code.

```ts
import { defineContract, defineServiceCatalog } from "@voloux/server/api-contract";
import { schema } from "@voloux/server/schema-engine";

export const UserDtoSchema = schema.named("UserDto", {
  userId: schema.uuid(),
  email: schema.string().email().pii(),
  displayName: schema.string().min(1).max(100),
  role: schema.enum(["member", "admin"]),
  taxId: schema.string().encrypted().blindIndexed().optional(),
});

export const getUserContract = defineContract({
  protocol: "http",
  method: "GET",
  path: "/v1/users/:userId",
  auth: { required: true, scopes: ["users:read"] },
  input: schema.object({ userId: schema.uuid(), includePermissions: schema.boolean().optional() }),
  output: schema.object({
    user: UserDtoSchema,
    permissions: schema.array(schema.string()).optional(),
  }),
  errors: ["UserNotFound", "AccountSuspended"] as const,
});

export const watchUserStatusContract = defineContract({
  protocol: "sse",
  path: "/v1/users/:userId/status",
  auth: { required: true, scopes: ["users:read"] },
  input: schema.object({ userId: schema.uuid() }),
  output: schema.object({
    userId: schema.uuid(),
    status: schema.enum(["online", "away", "offline"]),
  }),
  errors: ["UserNotFound"] as const,
});

export const UsersServiceCatalog = defineServiceCatalog("users", {
  version: "1.4.0",
  operations: { getUser: getUserContract, watchUserStatus: watchUserStatusContract },
});
```

### Compiling Standalone Zero-Node Client Packages

Call `RpcClientCompiler.compile(catalog, { packageName })` during build or release pipelines. The compiler emits four strict surfaces and verifies zero `node:*` imports with `ZeroNodeBundleAuditor`.

| Emitted File        | Consumer Subpath                | Purpose                                                                                      |
| :------------------ | :------------------------------ | :------------------------------------------------------------------------------------------- |
| `src/types.ts`      | `@acme/users-client`            | Exported DTO interfaces (`UserDto`), parameter types, output types, and literal error unions |
| `src/client.ts`     | `@acme/users-client`            | Typed `createUsersClient(config)` factory over Web Standard `fetch` and `AbortSignal`        |
| `src/validators.ts` | `@acme/users-client/validators` | Tree-shakeable client-side schemas stripped of server-only security tags                     |
| `src/testing.ts`    | `@acme/users-client/testing`    | Strongly typed mock client helper for consumer unit tests                                    |

_Source: `packages/server/src/rpc-client/compiler/compilers/rpc_client_compiler.ts`._

```ts
import { RpcClientCompiler, ZeroNodeBundleAuditor } from "@voloux/server/rpc-client";

const compiled = RpcClientCompiler.compile(UsersServiceCatalog, {
  packageName: "@acme/users-client",
});

const audit = ZeroNodeBundleAuditor.audit(compiled.files);
if (!audit.passed) {
  throw new Error(`Node imports leaked into client bundle: ${audit.violations.join(", ")}`);
}
```

### Consuming Typed Clients (`Result` Mode, Throw Mode, and Streaming)

Import `createRpcClient` from `@voloux/server/rpc-runtime` (zero `node:*` imports) or import the compiled package directly. Parameter routing interpolates `:param` segments, encodes query strings on `GET`/`DELETE`, and serializes JSON bodies on `POST`/`PUT`/`PATCH` automatically.

```ts
import { createRpcClient, RpcClientError } from "@voloux/server/rpc-runtime";

const usersClient = createRpcClient(UsersServiceCatalog, {
  baseUrl: "https://api.acme.internal",
  auth: async () => ({ type: "bearer", token: "active-token" }),
  defaultTimeoutMs: 5000,
});

// 1. Default Result mode (zero thrown exceptions)
const result = await usersClient.getUser({
  userId: "01947100-0000-7000-8000-000000000001",
  includePermissions: true,
});

if (!result.ok) {
  switch (result.error.code) {
    case "UserNotFound":
      console.warn("User missing");
      break;
    case "AccountSuspended":
      console.error(`Suspended (trace: ${result.error.correlationId ?? "none"})`);
      break;
    default:
      console.error(`Transport failure [${result.error.faultClass}]: ${result.error.code}`);
  }
} else {
  console.log(result.value.user.displayName);
}

// 2. Throwing mode for TanStack Query or imperative flows
try {
  const output = await usersClient
    .withThrow()
    .getUser({ userId: "01947100-0000-7000-8000-000000000001" }, { timeoutMs: 2000 });
  console.log(output.user.email);
} catch (error) {
  if (error instanceof RpcClientError) {
    console.error(error.rpcError.code, error.rpcError.faultClass, error.rpcError.retryable);
  }
}

// 3. Streaming SSE or WebSocket operations return typed AsyncIterables
const controller = new AbortController();
for await (const update of usersClient.watchUserStatus(
  { userId: "01947100-0000-7000-8000-000000000001" },
  { signal: controller.signal },
)) {
  console.log(update.userId, update.status);
  controller.abort();
}
```

For contracts declaring `idempotency: { required: true }`, `WebFetchRpcTransport` generates a random `Idempotency-Key` automatically if the caller omits `options.idempotencyKey` and reuses that exact key across retries on `retryable: true` transient failures.

### East-West Service-to-Service Transport (`platformRpcTransport`)

When one `@voloux/server` microservice invokes another, inject `platformRpcTransport` into `createRpcClient`. It reads the active `AmbientContextStore` automatically, forwards W3C `traceparent`, `x-correlation-id`, `x-tenant-id`, and remaining deadline budget (`x-deadline-ms`), attaches workload identity tokens, and runs every outbound call through the configured `ResiliencePipeline` circuit breaker and bulkhead.

```ts
import { createRpcClient, platformRpcTransport } from "@voloux/server/rpc-client";

const internalUsersClient = createRpcClient(UsersServiceCatalog, {
  baseUrl: "https://users.internal",
  transport: platformRpcTransport({
    baseUrl: "https://users.internal",
    ambientContext: runtime.ambientContext,
    resilience: serviceResiliencePipeline,
    circuitBreakerKey: "users-service",
    bulkheadKey: "users-service",
    workloadTokenProvider: async () => "workload-jwt",
  }),
});
```
