import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import {
  ArchitectureBoundaryAuditor,
  bootstrapPlatform,
  CapabilityNegotiator,
  createPlatform,
  createRpcClient,
  defineBucket,
  defineCache,
  defineCloudMappingProfile,
  defineContract,
  defineController,
  defineCron,
  defineCryptoKey,
  defineCustomResourcePort,
  defineDatabase,
  defineQueue,
  defineSearchIndex,
  defineSecret,
  defineServiceCatalog,
  defineSettings,
  defineTopic,
  defineWorkflow,
  DockerComposeProvisionerDriver,
  err,
  HotReloadPolicyStore,
  HttpTransportAdapter,
  InMemoryBrokerAdapter,
  InMemoryCacheAdapter,
  InMemoryDatabaseAdapter,
  InMemoryPqcCryptoAdapter,
  InMemorySecretsAdapter,
  InMemoryTelemetryAdapter,
  KubernetesProvisionerDriver,
  LayeredConfigLoader,
  NativeEscapeHatchAuditor,
  ok,
  OpenTofuProvisionerDriver,
  platformRpcTransport,
  RpcClientCompiler,
  RpcClientError,
  schema,
  secretRef,
  ServerCliRunner,
  standardAdapters,
  TopologyCompiler,
  WorkloadIdentityDetector,
  ZeroNodeBundleAuditor,
} from "../dist/index.js";

async function collectAsyncIterable<TItem>(iterable: AsyncIterable<TItem>): Promise<TItem[]> {
  const items: TItem[] = [];
  const iterator = iterable[Symbol.asyncIterator]();
  const pull = async (): Promise<void> => {
    const next = await iterator.next();
    if (next.done === true) {
      return;
    }
    items.push(next.value);
    return pull();
  };
  await pull();
  return items;
}

void describe("Config, Cloud Bootstrap, Infrastructure Graph, and Typed RPC Client (Sections 5, 6, 8, 9)", () => {
  void it("enforces 6-tier config precedence, rejects production plaintext secrets, and hot-reloads policies", async () => {
    const secrets = new InMemorySecretsAdapter({
      "db/primary-url": "postgres://prod-db.internal/ledger",
      "payouts/webhook-secret": "whsec_live_12345",
    });

    const prodLeak = await LayeredConfigLoader.load(
      { environment: "production", baseFile: { partnerSecret: "hardcoded-plaintext-secret" } },
      secrets,
    );
    assert.equal(prodLeak.ok, false);

    const merged = await LayeredConfigLoader.load(
      {
        environment: "production",
        defaults: { limit: 10, dbUrl: secretRef("db/primary-url") },
        baseFile: { limit: 20 },
        envOverlay: { limit: 30 },
        secretValues: { webhook: "secret://payouts/webhook-secret" },
        envVars: { limit: "40" },
        dynamicOverrides: { limit: 50 },
      },
      secrets,
    );
    assert.equal(merged.ok, true);
    assert.equal(merged.value["limit"], 50);
    assert.equal(merged.value["dbUrl"], "postgres://prod-db.internal/ledger");
    assert.equal(merged.value["webhook"], "whsec_live_12345");

    const policies = new HotReloadPolicyStore({ defaultCacheTtlMs: 30_000 });
    let observedTtl = 0;
    const unsub = policies.subscribe((snap) => {
      observedTtl = snap.defaultCacheTtlMs;
    });
    policies.applyAtomicUpdate({ defaultCacheTtlMs: 120_000, featureFlags: { pqcStrict: true } });
    unsub();
    assert.equal(observedTtl, 120_000);
    assert.equal(policies.getSnapshot().featureFlags["pqcStrict"], true);
  });

  void it("detects cloud workload identities, negotiates capabilities, fails preflight fast on drift, and runs zero-hardcoding bootstrap", async () => {
    assert.equal(
      WorkloadIdentityDetector.detect({ AWS_WEB_IDENTITY_TOKEN_FILE: "/var/run/token" }).provider,
      "aws",
    );
    assert.equal(
      WorkloadIdentityDetector.detect({ GOOGLE_CLOUD_PROJECT: "voloux-prod" }).provider,
      "gcp",
    );
    assert.equal(
      WorkloadIdentityDetector.detect({ AZURE_FEDERATED_TOKEN_FILE: "/var/run/az" }).provider,
      "azure",
    );
    assert.equal(
      WorkloadIdentityDetector.detect({ VAULT_ADDR: "https://vault.local" }).provider,
      "kubernetes-vault",
    );
    assert.equal(WorkloadIdentityDetector.detect({}).provider, "local");

    const capCheck = CapabilityNegotiator.verify({
      adapters: { database: { name: "kv-only", capabilities: { acidTransactions: false } } },
      requires: { database: ["acidTransactions"] },
    });
    assert.equal(capCheck.satisfied, false);
    assert.equal(capCheck.diagnostics[0]?.includes("acidTransactions"), true);

    const db = new InMemoryDatabaseAdapter();
    db.setSchemaChecksum("001_init", "live-checksum-drifted");
    const driftingPlatform = createPlatform({
      service: { name: "drift-api", version: "1.0.0", environment: "test" },
      database: db,
      cache: new InMemoryCacheAdapter(),
      broker: new InMemoryBrokerAdapter(),
      crypto: new InMemoryPqcCryptoAdapter(),
      telemetry: new InMemoryTelemetryAdapter(),
      transport: new HttpTransportAdapter({ port: 0 }),
      expectedMigrations: { "001_init": "expected-checksum-abc" },
      controllers: [],
    });
    const report = await driftingPlatform.runPreflight();
    assert.equal(report.ok, false);
    assert.ok(report.durationMs <= 5000);

    const PayoutSettings = defineSettings("payouts", {
      dailyLimitCents: schema.int().min(1),
      partnerWebhookSecret: schema.string().secret(),
    });
    const secrets = new InMemorySecretsAdapter({ "payouts/webhook": "whsec_resolved" });
    const boot = await bootstrapPlatform({
      serviceName: "ledger-api",
      environment: "development",
      env: {},
      secretStore: secrets,
      cloudConfigDocument: {
        adapters: {
          database: { type: "memory" },
          cache: { type: "memory" },
          broker: { type: "memory" },
          crypto: { type: "memory" },
          transport: { type: "memory" },
        },
        payouts: { dailyLimitCents: 250_000, partnerWebhookSecret: "secret://payouts/webhook" },
      },
      requires: {
        database: ["acidTransactions", "savepoints"],
        cache: ["distributedLocks", "singleflight"],
        crypto: ["pqcKem", "pqcSigning"],
      },
      adapters: standardAdapters,
      settings: [PayoutSettings],
      controllers: [],
    });
    const bootStarted = await boot.runtime.start();
    assert.equal(bootStarted.ok, true);
    const hydrated = boot.runtime.container.resolve(PayoutSettings.token);
    assert.equal(hydrated.dailyLimitCents, 250_000);
    assert.equal(hydrated.partnerWebhookSecret, "whsec_resolved");
    await boot.runtime.stop();
  });

  void it("compiles all 10 cloud-agnostic resources, least-privilege IAM, provisioners, and static auditors", async () => {
    const db = defineDatabase("ledger-db", { engineClass: "relational", replicas: 2 });
    const cache = defineCache("session-cache", { clustered: true, distributedLocks: true });
    const bucket = defineBucket("invoices", {
      versioning: true,
      encryption: { profile: "fieldEncryption" },
      lifecycle: { deleteAfterDays: 2555 },
    });
    const queue = defineQueue("settlement-jobs", {
      fifo: true,
      maxAttempts: 5,
      deadLetterQueue: true,
    });
    const topic = defineTopic("payout-events", { ordering: "per-key", retentionHours: 168 });
    const cron = defineCron("daily-recon", {
      schedule: "0 2 * * *",
      timezone: "UTC",
      overlapPolicy: "forbid",
      timeoutSeconds: 600,
    });
    const search = defineSearchIndex("ledger-search", { vectorDimensions: 768 });
    const workflow = defineWorkflow("payout-saga", { durableState: true });
    const key = defineCryptoKey("root-pqc", { suite: "ML-KEM-768", rotationDays: 90 });
    const secret = defineSecret("webhook-key", { classification: "secret" });
    const custom = defineCustomResourcePort("gpu-pool", { accelerators: "h100" });

    const manifest = TopologyCompiler.extract({
      serviceName: "ledger-api",
      resources: [db, cache, bucket, queue, topic, cron, search, workflow, key, secret, custom],
      grants: [
        { principal: "billing-service", grant: bucket.grant("read", "write") },
        { principal: "billing-service", grant: topic.grant("publish") },
      ],
    });
    assert.equal(manifest.resources.length, 11);
    assert.equal(manifest.iamPolicies.length, 2);
    assert.deepEqual(manifest.iamPolicies[0]?.actions, ["read", "write"]);

    const profile = defineCloudMappingProfile({
      name: "aws-prod",
      cloud: "aws",
      region: "us-east-1",
      environment: "production",
      tags: { costCenter: "core-payments" },
      resourceOverrides: { invoices: { objectLockMode: "COMPLIANCE" } },
    });

    const tfOut = new OpenTofuProvisionerDriver().compile(manifest, profile);
    const mainTf = tfOut.files["main.tf"] ?? "";
    assert.equal(mainTf.includes('resource "aws_bucket" "invoices"'), true);
    assert.equal(mainTf.includes("voloux_iam_binding"), true);
    assert.equal(tfOut.bindingManifest.signatureSha256.length, 64);

    const k8sOut = new KubernetesProvisionerDriver().compile(manifest, profile);
    assert.equal(k8sOut.files["crossplane-claims.yaml"]?.includes("BucketClaim"), true);

    const composeOut = new DockerComposeProvisionerDriver().compile(manifest, profile);
    assert.equal(composeOut.files["docker-compose.yml"]?.includes("postgres:17-alpine"), true);

    const nativeReport = NativeEscapeHatchAuditor.scanSourceMap({
      "repo.ts":
        'await store.withNative({ vendor: "postgres", operation: "cte", tenantScopeAttested: true }, fn);',
    });
    assert.equal(nativeReport.totalCallSites, 1);
    assert.equal(nativeReport.byVendor["postgres"], 1);

    const srcDir = fileURLToPath(new URL("../src", import.meta.url));
    const boundaryReport = await ArchitectureBoundaryAuditor.auditSrcDirectory(srcDir);
    assert.equal(boundaryReport.passed, true, JSON.stringify(boundaryReport.violations));

    const cliHelp = await ServerCliRunner.run(["help"]);
    assert.equal(cliHelp.exitCode, 0);
    const cliRuntime = await ServerCliRunner.run(["audit", "runtime"]);
    assert.equal(cliRuntime.exitCode, 0);
    const cliBoundaries = await ServerCliRunner.run(["audit", "boundaries", srcDir]);
    assert.equal(cliBoundaries.exitCode, 0);
  });

  void it("compiles standalone zero-Node RPC clients and executes Result, throw, SSE, and east-west calls live", async () => {
    const UserDtoSchema = schema.named("UserDto", {
      userId: schema.uuid(),
      email: schema.string().email().pii(),
      displayName: schema.string().min(1).max(100),
      role: schema.enum(["member", "admin"]),
      secretTaxId: schema.string().encrypted().blindIndexed().optional(),
    });

    const getUserContract = defineContract({
      protocol: "http",
      method: "GET",
      path: "/v1/users/:userId",
      auth: { required: false, public: true, auditJustification: "RPC test endpoint" },
      input: schema.object({
        userId: schema.uuid(),
        includePermissions: schema.boolean().optional(),
      }),
      output: schema.object({
        user: UserDtoSchema,
        observedTraceId: schema.string(),
        observedTenantId: schema.string(),
      }),
      errors: ["UserNotFound", "AccountSuspended"] as const,
    });

    const watchStatusContract = defineContract({
      protocol: "sse",
      path: "/v1/users/:userId/status",
      auth: { required: false, public: true, auditJustification: "SSE stream test" },
      input: schema.object({ userId: schema.uuid() }),
      output: schema.object({
        userId: schema.uuid(),
        status: schema.enum(["online", "away", "offline"]),
      }),
      errors: ["UserNotFound"] as const,
    });

    const UsersServiceCatalog = defineServiceCatalog("users", {
      version: "1.4.0",
      operations: { getUser: getUserContract, watchUserStatus: watchStatusContract },
    });

    const compiled = RpcClientCompiler.compile(UsersServiceCatalog, {
      packageName: "@acme/users-client",
    });
    assert.equal(compiled.zeroNodeAuditPassed, true);
    assert.deepEqual(compiled.exportedDtoNames, ["UserDto"]);
    assert.equal(compiled.files["src/types.ts"]?.includes("export interface UserDto"), true);
    assert.equal(ZeroNodeBundleAuditor.audit(compiled.files).passed, true);
    const validatorsFile = compiled.files["src/validators.ts"] ?? "";
    assert.equal(validatorsFile.includes('"encrypted":true'), false);
    assert.equal(validatorsFile.includes('"pii":true'), false);

    const userId = "01947100-0000-7000-8000-000000000001";
    const missingId = "01947100-0000-7000-8000-000000000099";

    const getUserController = defineController({
      contract: getUserContract,
      inject: {},
      handle: async ({ input, context }) => {
        await Promise.resolve();
        if (input.userId === missingId) {
          return err("UserNotFound");
        }
        return ok({
          user: {
            userId: input.userId,
            email: "ada@acme.test",
            displayName: "Ada Lovelace",
            role: "admin" as const,
          },
          observedTraceId: context.traceId,
          observedTenantId: context.tenantId ?? "none",
        });
      },
    });

    const watchStatusController = defineController({
      contract: watchStatusContract,
      inject: {},
      handle: async () => {
        await Promise.resolve();
        return err("UserNotFound");
      },
      async *stream({ input }) {
        await Promise.resolve();
        yield { userId: input.userId, status: "online" as const };
        yield { userId: input.userId, status: "away" as const };
      },
    });

    const platform = createPlatform({
      service: { name: "users-api", version: "1.4.0", environment: "test" },
      transport: new HttpTransportAdapter({ port: 0, host: "127.0.0.1" }),
      database: new InMemoryDatabaseAdapter(),
      cache: new InMemoryCacheAdapter(),
      broker: new InMemoryBrokerAdapter(),
      crypto: new InMemoryPqcCryptoAdapter(),
      telemetry: new InMemoryTelemetryAdapter(),
      controllers: [getUserController, watchStatusController],
    });
    const started = await platform.start();
    assert.equal(started.ok, true);
    const addr = platform.getAddress();
    assert.ok(addr !== null);
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    try {
      const client = createRpcClient(UsersServiceCatalog, { baseUrl });
      const okRes = await client.getUser({ userId, includePermissions: true });
      assert.equal(okRes.ok, true);
      assert.equal(okRes.value.user.displayName, "Ada Lovelace");

      const errRes = await client.getUser({ userId: missingId });
      assert.equal(errRes.ok, false);
      assert.equal(errRes.error.code, "UserNotFound");

      await assert.rejects(
        async () => client.withThrow().getUser({ userId: missingId }),
        (thrown: unknown) =>
          thrown instanceof RpcClientError && thrown.rpcError.code === "UserNotFound",
      );

      const updates = await collectAsyncIterable(client.watchUserStatus({ userId }));
      assert.deepEqual(
        updates.map((u) => u.status),
        ["online", "away"],
      );

      const eastWestClient = createRpcClient(UsersServiceCatalog, {
        baseUrl,
        transport: platformRpcTransport({ baseUrl, ambientContext: platform.ambientContext }),
      });
      const eastWestRes = await platform.ambientContext.run(
        {
          correlationId: "corr-ew-1",
          traceId: "abcdef0123456789abcdef0123456789",
          spanId: "1234567890abcdef",
          tenantId: "tenant-east-west",
          tenantTier: "enterprise",
          actor: null,
          deadlineSignal: new AbortController().signal,
          deadlineAtMonotonicMs: performance.now() + 5000,
          idempotencyKey: null,
          activeTransaction: null,
          isPublicRoute: false,
          recentWrites: new Map(),
          fencingTokens: new Map(),
        },
        async () => eastWestClient.getUser({ userId }),
      );
      assert.equal(eastWestRes.ok, true);
      assert.equal(eastWestRes.value.observedTraceId, "abcdef0123456789abcdef0123456789");
      assert.equal(eastWestRes.value.observedTenantId, "tenant-east-west");
    } finally {
      await platform.stop();
    }
  });
});
