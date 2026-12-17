import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";

import {
  ArchitectureBoundaryAuditor,
  defineBucket,
  defineCache,
  defineCloudMappingProfile,
  defineCron,
  defineCryptoKey,
  defineCustomResourcePort,
  defineDatabase,
  defineQueue,
  defineSearchIndex,
  defineSecret,
  defineTopic,
  defineWorkflow,
  DockerComposeProvisionerDriver,
  KubernetesProvisionerDriver,
  NativeEscapeHatchAuditor,
  OpenTofuProvisionerDriver,
  TopologyCompiler,
} from "../../../dist/infrastructure/index.js";
import { schema } from "../../../dist/schema-engine/index.js";

void describe("Infrastructure Module", () => {
  void describe("Resource Primitives", () => {
    void it("creates all 11 primitives with identifier validation, deep freeze, schemaIr extraction, and deduplicated grants", () => {
      assert.throws(() => defineDatabase("bad name!", { engineClass: "relational" }), TypeError);
      assert.throws(() => defineCache("", {}), TypeError);
      assert.throws(() => defineBucket("b", { maxObjectBytes: 0 }), RangeError);
      assert.throws(
        () =>
          defineCron("c", {
            schedule: "   ",
            timezone: "UTC",
            overlapPolicy: "forbid",
            timeoutSeconds: 60,
          }),
        TypeError,
      );

      const eventSchema = schema.object({ orderId: schema.string(), total: schema.int() });
      const db = defineDatabase("orders-db", {
        engineClass: "relational",
        replicas: 2,
        backupRetentionDays: 30,
      });
      const cache = defineCache("sessions-cache", {
        evictionPolicy: "allkeys-lru",
        distributedLocks: true,
      });
      const queue = defineQueue("jobs-queue", {
        fifo: true,
        maxAttempts: 5,
        deadLetterQueue: true,
        payloadSchema: eventSchema,
      });
      const topic = defineTopic("order-events", {
        ordering: "per-key",
        retentionHours: 72,
        schema: eventSchema,
      });
      const bucket = defineBucket("invoices-bucket", {
        versioning: true,
        encryption: { profile: "pqc-envelope" },
        lifecycle: { deleteAfterDays: 365 },
      });
      const secret = defineSecret("stripe-key", { classification: "secret", rotationDays: 90 });
      const cron = defineCron("nightly-reconcile", {
        schedule: "0 2 * * *",
        timezone: "UTC",
        overlapPolicy: "forbid",
        timeoutSeconds: 300,
      });
      const workflow = defineWorkflow("payout-saga", {
        durableState: true,
        maxDurationSeconds: 3600,
      });
      const cryptoKey = defineCryptoKey("audit-signer", {
        suite: "ML-DSA-65",
        rotationDays: 180,
        hsmBacked: true,
      });
      const search = defineSearchIndex("catalog-idx", {
        analyzers: ["english"],
        vectorDimensions: 768,
      });
      const custom = defineCustomResourcePort("gpu-pool", {
        tier: "h100",
        nested: { minNodes: 1 },
      });

      const allKinds = [
        db,
        cache,
        queue,
        topic,
        bucket,
        secret,
        cron,
        workflow,
        cryptoKey,
        search,
        custom,
      ].map((r) => r.kind);
      assert.deepEqual(allKinds, [
        "database",
        "cache",
        "queue",
        "topic",
        "bucket",
        "secret",
        "cron",
        "workflow",
        "cryptoKey",
        "searchIndex",
        "custom",
      ]);

      // Deep freeze verification
      assert.equal(Object.isFrozen(bucket), true);
      assert.equal(Object.isFrozen(bucket.config), true);
      assert.equal(Object.isFrozen(bucket.config.encryption), true);
      assert.equal(Object.isFrozen(custom.config.nested), true);

      // schemaIr extracted without leaking live SchemaNode into serializable config
      assert.equal(queue.schemaIr !== undefined, true);
      assert.equal("payloadSchema" in queue.config, false);
      assert.equal(topic.schemaIr !== undefined, true);
      assert.equal("schema" in topic.config, false);

      // Non-empty deduplicated grant()
      assert.throws(() => db.grant(), TypeError);
      const grant = db.grant("write", "read", "write");
      assert.deepEqual(grant.actions, ["write", "read"]);
      assert.equal(Object.isFrozen(grant.actions), true);
    });
  });

  void describe("TopologyCompiler", () => {
    void it("produces deterministic SHA-256 across shuffled orders & keys, aggregates IAM, and rejects duplicates/orphans", () => {
      const dbA = defineDatabase("alpha-db", { engineClass: "relational", replicas: 1 });
      const customA = defineCustomResourcePort("zeta-port", { b: 2, a: { y: 1, x: 0 } });
      const customB = defineCustomResourcePort("zeta-port", { a: { x: 0, y: 1 }, b: 2 });

      const manifest1 = TopologyCompiler.extract({
        serviceName: "billing",
        resources: [dbA, customA],
        grants: [
          { principal: "billing-api", grant: dbA.grant("write") },
          { principal: "billing-api", grant: dbA.grant("read", "write") },
          { principal: "billing-worker", grant: customA.grant("consume") },
        ],
      });

      const manifest2 = TopologyCompiler.extract({
        serviceName: "billing",
        resources: [customB, dbA],
        grants: [
          { principal: "billing-worker", grant: customB.grant("consume") },
          { principal: "billing-api", grant: dbA.grant("read") },
          { principal: "billing-api", grant: dbA.grant("write") },
        ],
      });

      assert.equal(manifest1.digestSha256, manifest2.digestSha256);
      assert.equal(manifest1.digestSha256.length, 64);
      assert.deepEqual(manifest1.iamPolicies, [
        {
          principal: "billing-api",
          resourceName: "alpha-db",
          resourceKind: "database",
          actions: ["read", "write"],
        },
        {
          principal: "billing-worker",
          resourceName: "zeta-port",
          resourceKind: "custom",
          actions: ["consume"],
        },
      ]);

      // Duplicate resource rejection
      assert.throws(() => {
        TopologyCompiler.extract({
          serviceName: "billing",
          resources: [dbA, defineCache("alpha-db", {})],
          grants: [],
        });
      }, /Duplicate resource name "alpha-db"/);

      // Orphan grant rejection
      const undeclared = defineQueue("ghost-q", {});
      assert.throws(() => {
        TopologyCompiler.extract({
          serviceName: "billing",
          resources: [dbA],
          grants: [{ principal: "worker", grant: undeclared.grant("publish") }],
        });
      }, /Dangling grant/);

      // Kind mismatch rejection
      assert.throws(() => {
        TopologyCompiler.extract({
          serviceName: "billing",
          resources: [dbA],
          grants: [
            {
              principal: "worker",
              grant: { resourceName: "alpha-db", resourceKind: "cache", actions: ["read"] },
            },
          ],
        });
      }, /Grant kind mismatch/);
    });
  });

  void describe("Provisioner Drivers", () => {
    void it("escapes hostile HCL/YAML strings, handles identifier collisions/digit prefixes, enforces security hardening, and signs bindings", () => {
      const hostileStr = `val"with\nnewline\${interp}%{directive}`;
      const r1 = defineDatabase("123-primary", { engineClass: "relational" });
      const r2 = defineCache("foo-bar", {});
      const r3 = defineBucket("foo.bar", { versioning: true });
      const r4 = defineCustomResourcePort(
        "Very_Long_Upper_Resource_Name_Exceeding_Sixty_Three_Characters_Total_Length",
        { note: hostileStr },
      );

      const manifest = TopologyCompiler.extract({
        serviceName: "Order_Service",
        resources: [r1, r2, r3, r4],
        grants: [
          { principal: "API_Gateway", grant: r1.grant("read", "write") },
          { principal: "API_Gateway", grant: r3.grant("read") },
        ],
      });

      const profile = defineCloudMappingProfile({
        name: "aws-prod",
        cloud: "aws",
        environment: "Prod_US",
        region: "us-east-1",
        tags: { owner: hostileStr },
      });

      // 1. OpenTofuProvisionerDriver
      const tofu = new OpenTofuProvisionerDriver().compile(manifest, profile);
      const tf = tofu.files["main.tf"] ?? "";
      assert.equal(tf.includes('resource "aws_database" "r_123_primary"'), true);
      assert.equal(tf.includes('resource "aws_cache" "foo_bar"'), true);
      assert.equal(tf.includes('resource "aws_bucket" "foo_bar_2"'), true);
      // Hostile HCL strings escaped: \" \n $${ %%{ (never unescaped ${ or %{)
      assert.equal(tf.includes(`\\"with\\nnewline$\${interp}%%{directive}`), true);
      assert.equal(/(?<!\$)\$\{interp\}/.test(tf), false);
      assert.equal(/(?<!%)%\{directive\}/.test(tf), false);
      // Binding manifest signature integrity
      const expectedTofuSig = createHash("sha256")
        .update(
          JSON.stringify({
            serviceName: tofu.bindingManifest.serviceName,
            environment: tofu.bindingManifest.environment,
            cloud: tofu.bindingManifest.cloud,
            bindings: tofu.bindingManifest.bindings,
          }),
        )
        .digest("hex");
      assert.equal(tofu.bindingManifest.signatureSha256, expectedTofuSig);

      // 2. KubernetesProvisionerDriver
      const k8s = new KubernetesProvisionerDriver().compile(manifest, profile);
      const yaml = k8s.files["crossplane-claims.yaml"] ?? "";
      assert.equal(yaml.includes('kind: "ServiceAccount"'), true);
      assert.equal(yaml.includes("automountServiceAccountToken: false"), true);
      assert.equal(yaml.includes('kind: "Role"'), true);
      assert.equal(yaml.includes('kind: "RoleBinding"'), true);
      assert.equal(yaml.includes('namespace: "prod-us"'), true);
      assert.equal(yaml.includes(JSON.stringify(hostileStr)), true);
      // DNS-1123 sanitization: lowercase, <=63 chars, no trailing hyphen, collision deduplication
      for (const binding of Object.values(k8s.bindingManifest.bindings)) {
        assert.ok(binding.resourceId.length <= 63);
        assert.match(binding.resourceId, /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/);
      }
      assert.notEqual(
        k8s.bindingManifest.bindings["foo-bar"]?.resourceId,
        k8s.bindingManifest.bindings["foo.bar"]?.resourceId,
      );

      // 3. DockerComposeProvisionerDriver
      const composeHardened = new DockerComposeProvisionerDriver().compile(manifest, profile);
      const composeYaml = composeHardened.files["docker-compose.yml"] ?? "";
      assert.equal(composeYaml.includes("minio/minio:RELEASE.2025-02-07T23-21-09Z"), true);
      assert.equal(composeYaml.includes("minio:latest"), false);
      assert.equal(composeYaml.includes('"no-new-privileges:true"'), true);
      assert.equal(composeYaml.includes("read_only: true"), true);
      assert.equal(composeYaml.includes("healthcheck:"), true);
      assert.equal(composeYaml.includes(JSON.stringify(hostileStr)), true);

      const composeUnhardened = new DockerComposeProvisionerDriver({
        securityHardening: false,
      }).compile(manifest, profile);
      assert.equal(
        (composeUnhardened.files["docker-compose.yml"] ?? "").includes("read_only: true"),
        false,
      );
    });
  });

  void describe("ArchitectureBoundaryAuditor & NativeEscapeHatchAuditor", () => {
    void it("detects layer violations, dynamic imports, and bare builtins while ignoring comments and tests/", () => {
      const report = ArchitectureBoundaryAuditor.auditSourceMap({
        "domain/entity.ts": [
          '// import fs from "node:fs";',
          '/* import { x } from "../persistence/index.js"; */',
          'import { readFile } from "fs/promises";',
          'const mod = await import("../database-cache/index.js");',
        ].join("\n"),
        "domain/tests/entity.test.ts": 'import fs from "node:fs";',
        "domain/entity.spec.ts": 'import crypto from "crypto";',
        "service/order_service.ts": 'import { ok } from "../result-pipeline/index.js";',
      });

      assert.equal(report.passed, false);
      assert.equal(report.violations.length, 2);
      assert.deepEqual(
        report.violations.map((v) => ({ file: v.file, line: v.line, specifier: v.specifier })),
        [
          { file: "domain/entity.ts", line: 3, specifier: "fs/promises" },
          { file: "domain/entity.ts", line: 4, specifier: "../database-cache/index.js" },
        ],
      );
    });

    void it("scans withNative call sites with nested generics and braces while ignoring comments and test files", () => {
      const report = NativeEscapeHatchAuditor.scanSourceMap({
        "crypto/kms.ts": [
          '// adapter.withNative({ vendor: "commented-out" })',
          '/* adapter.withNative({ vendor: "block-commented" }) */',
          "const a = adapter.withNative<Record<string, Array<number>>>({",
          '  meta: { nested: { label: "}" } },',
          '  vendor: "aws-kms",',
          "});",
          'const b = db.withNative({ vendor: "postgres-pgvector" });',
        ].join("\n"),
        "crypto/tests/kms.test.ts": 'adapter.withNative({ vendor: "test-vendor" });',
      });

      assert.equal(report.totalCallSites, 2);
      assert.deepEqual(report.byVendor, { "aws-kms": 1, "postgres-pgvector": 1 });
      assert.deepEqual(report.sites, [
        { file: "crypto/kms.ts", line: 3, vendor: "aws-kms" },
        { file: "crypto/kms.ts", line: 7, vendor: "postgres-pgvector" },
      ]);
    });
  });
});
