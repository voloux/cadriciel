# Declarative Infrastructure Topology and Provisioners

The `@voloux/server/infrastructure` subpath defines cloud-agnostic resource primitives, compiles deterministic topology manifests with least-privilege access policies, emits infrastructure artifacts through pluggable provisioner drivers, and audits architectural boundaries and native vendor escape hatches. This element executes in the Node.js runtime as build-time and composition tooling using `node:crypto` and `node:fs/promises`.

## Responsibilities

- **Cloud-agnostic resource declarations:** Models 11 resource kinds (`database`, `cache`, `bucket`, `queue`, `topic`, `cron`, `searchIndex`, `workflow`, `cryptoKey`, `secret`, `custom`) with validated bounds, deep-frozen config, and explicit `.grant(...actions)` builders.
- **Deterministic topology extraction:** Compiles declared resources and principal grants into a canonically sorted `TopologyManifest` (`manifestVersion: "1.0.0"`) sealed with a SHA-256 `digestSha256`.
- **Multi-target artifact compilation:** Translates a single `TopologyManifest` and `CloudMappingProfile` into OpenTofu HashiCorp Configuration Language, Kubernetes Crossplane claims with role-based access control, or hardened Docker Compose files plus a signed `RuntimeBindingManifest`.
- **Static boundary auditing:** Scans TypeScript source maps or directories with `ArchitectureBoundaryAuditor` to enforce downward layer import rules across seven core folders.
- **Native escape-hatch inventory:** Tracks `withNative({ vendor })` call sites through `NativeEscapeHatchAuditor` to quantify provider lock-in surface area.

## Usage

```ts
import {
  OpenTofuProvisionerDriver,
  TopologyCompiler,
  defineCloudMappingProfile,
  defineDatabase,
  defineQueue,
} from "@voloux/server/infrastructure";

const ordersDb = defineDatabase("orders-db", {
  engineClass: "relational",
  requiredCapabilities: ["acidTransactions", "savepoints"],
  replicas: 2,
  backupRetentionDays: 30,
});
const dispatchQueue = defineQueue("order-dispatch", {
  fifo: true,
  visibilityTimeoutSeconds: 30,
  maxAttempts: 5,
  deadLetterQueue: true,
});

const manifest = TopologyCompiler.extract({
  serviceName: "orders",
  resources: [ordersDb, dispatchQueue],
  grants: [
    { principal: "orders-api", grant: ordersDb.grant("read", "write") },
    { principal: "orders-api", grant: dispatchQueue.grant("enqueue") },
  ],
});

const profile = defineCloudMappingProfile({
  name: "aws-prod",
  cloud: "aws",
  region: "us-east-1",
  environment: "prod",
  tags: { team: "commerce" },
});

const compiled = new OpenTofuProvisionerDriver().compile(manifest, profile);
console.log(manifest.digestSha256, Object.keys(compiled.files));
```

## Exports, Props, and Options

The subpath exports 12 resource primitive builders, four compiler and auditor tools, three provisioner drivers, and 10 TypeScript interfaces.

### Resource Primitives

Every primitive delegates to `createResourceDefinition`, which requires an identifier-safe `name` matching `/^[a-zA-Z0-9_][a-zA-Z0-9._-]*$/` and rejects empty `.grant()` calls with `TypeError`.

| Export                     | `ResourceKind`     | Required Config                                           | Optional Config and Constraints                                                                                 |
| :------------------------- | :----------------- | :-------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------- |
| `defineDatabase`           | `"database"`       | `engineClass` (`"relational" \| "document"`)              | `requiredCapabilities`, `replicas` (integer `>= 0`), `backupRetentionDays` (`>= 0`)                             |
| `defineCache`              | `"cache"`          | None                                                      | `evictionPolicy` (`"allkeys-lru" \| "volatile-lru" \| "noeviction"`), `clustered`, `distributedLocks`           |
| `defineBucket`             | `"bucket"`         | None                                                      | `versioning`, `encryption`, `lifecycle.deleteAfterDays` (`> 0`), `maxObjectBytes` (`> 0`)                       |
| `defineQueue`              | `"queue"`          | None                                                      | `fifo`, `visibilityTimeoutSeconds` (`> 0`), `maxAttempts` (integer `>= 1`), `deadLetterQueue`, `payloadSchema`  |
| `defineTopic`              | `"topic"`          | None                                                      | `ordering` (`"per-key" \| "unordered"`), `retentionHours` (`> 0`), `schema`                                     |
| `defineCron`               | `"cron"`           | `schedule`, `timezone`, `overlapPolicy`, `timeoutSeconds` | Non-empty `schedule` and `timezone`; `overlapPolicy` (`"forbid" \| "allow" \| "replace"`); `timeoutSeconds > 0` |
| `defineSearchIndex`        | `"searchIndex"`    | None                                                      | `analyzers`, `vectorDimensions` (integer `> 0`), `consistency`                                                  |
| `defineWorkflow`           | `"workflow"`       | None                                                      | `durableState`, `maxDurationSeconds` (`> 0`), `compensationTimeoutSeconds` (`> 0`)                              |
| `defineCryptoKey`          | `"cryptoKey"`      | `suite`, `rotationDays`                                   | `suite` (`"ML-KEM-768" \| "ML-DSA-65" \| "SLH-DSA-SHA2-128s"`), `rotationDays > 0`, `hsmBacked`                 |
| `defineSecret`             | `"secret"`         | `classification` (`"secret" \| "pii"`)                    | `rotationDays` (`> 0`)                                                                                          |
| `defineCustomResourcePort` | `"custom"`         | Custom `TConfig` record                                   | Deep-frozen arbitrary provider extension config                                                                 |
| `createResourceDefinition` | Any `ResourceKind` | `kind`, `name`, `config`                                  | Optional `schemaNode` serialized into `schemaIr` without stripping server metadata                              |

_Source: `packages/server/src/infrastructure/primitives/`._

### Compiler, Provisioners, and Auditors

| Export                           | Driver / Method                               | Options and Defaults                                                                                                                 | Emitted Output / Behavior                                                                                                         |
| :------------------------------- | :-------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------- |
| `TopologyCompiler`               | `extract({ serviceName, resources, grants })` | Rejects blank names, duplicate resources, dangling grants, kind mismatches, and empty actions                                        | Deep-frozen `TopologyManifest` with canonical SHA-256 `digestSha256`                                                              |
| `defineCloudMappingProfile`      | `(profile) => CloudMappingProfile`            | `cloud` (`"aws" \| "gcp" \| "azure" \| "kubernetes" \| "local"`), `region`, `environment`, `tags`, `resourceOverrides?`              | Shallow-frozen profile shared across provisioners                                                                                 |
| `OpenTofuProvisionerDriver`      | `name: "opentofu-hcl"`                        | `resourceTypeOverrides?` (`"<cloud>:<kind>"` or `"<kind>"`)                                                                          | Emits `main.tf` (OpenTofu `>= 1.8.0`, `voloux_iam_binding`) and signed `bindings.manifest.json`                                   |
| `KubernetesProvisionerDriver`    | `name: "kubernetes-crossplane"`               | `apiVersion` (`"platform.voloux.dev/v1alpha1"`), `namespace`, `resourceRequests` (`100m`/`128Mi`), `resourceLimits` (`500m`/`512Mi`) | Emits `crossplane-claims.yaml` (non-root `securityContext`, `ServiceAccount`, `Role`, `RoleBinding`) and `bindings.manifest.json` |
| `DockerComposeProvisionerDriver` | `name: "docker-compose"`                      | `images?`; `securityHardening` default `true` (`noNewPrivileges`, `readOnly`, `512M`, `0.50` CPU, healthcheck)                       | Emits `docker-compose.yml` (Postgres 17, Valkey 8, NATS 2.10, MinIO, Alpine defaults) and `bindings.manifest.json`                |
| `ArchitectureBoundaryAuditor`    | `auditSourceMap`, `auditSrcDirectory`         | `excludeDirs`, `excludeFilePatterns`, `extraLayerRules`                                                                              | Enforces import boundaries for `ports`, `domain`, `api-contract`, `controller`, `service`, `internal-service`, and `persistence`  |
| `NativeEscapeHatchAuditor`       | `scanSourceMap`, `scanDirectory`              | `excludeDirs`, `excludeFilePatterns`                                                                                                 | Extracts `withNative({ vendor })` sites into `NativeAuditReport`                                                                  |

_Source: `packages/server/src/infrastructure/compiler/`, `provisioners/`, and `types/`._

Exported types include `BoundaryAuditReport`, `CloudMappingProfile`, `NativeAuditReport`, `ProvisionerDriver`, `ResourceAction`, `ResourceDefinition`, `ResourceGrant`, `ResourceKind`, `RuntimeBindingManifest`, and `TopologyManifest`.

## Layout and Scoped Tests

- **`primitives/`:** Contains `createResourceDefinition` and 11 resource declaration factories.
- **`compiler/`:** Contains `TopologyCompiler`, `defineCloudMappingProfile`, `ArchitectureBoundaryAuditor`, and `NativeEscapeHatchAuditor`.
- **`provisioners/`:** Implements `OpenTofuProvisionerDriver`, `KubernetesProvisionerDriver`, and `DockerComposeProvisionerDriver`.
- **`types/`:** Defines manifest, profile, driver, resource, and audit report interfaces.
- **`tests/`:** Verifies resource validation, deterministic digests, driver artifacts, boundary auditing, and native call-site scanning.

Building `@voloux/server` precedes running the scoped test suite directly with Node.js:

```bash
pnpm --filter @voloux/server run build
node --test packages/server/src/infrastructure/tests/infrastructure.test.ts
```
