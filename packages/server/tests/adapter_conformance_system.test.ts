import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createTestRuntime,
  defineContract,
  defineController,
  defineServiceCatalog,
  InMemoryBrokerAdapter,
  InMemoryCacheAdapter,
  InMemoryDatabaseAdapter,
  InMemoryPqcCryptoAdapter,
  NatsBrokerAdapter,
  NodePqcCryptoAdapter,
  ok,
  PostgresAdapter,
  runBrokerConformanceSuite,
  runCacheLockConformanceSuite,
  runCryptoConformanceSuite,
  runDatabaseConformanceSuite,
  runRedactionFuzzSuite,
  runRpcConformanceSuite,
  schema,
  ValkeyAdapter,
} from "../dist/index.js";

void describe("Cross-Adapter Black-Box Conformance Certification", () => {
  void it("certifies all shipped Layer 6 storage, cache, broker, crypto, redaction, and RPC adapters", async () => {
    const dbSuite = await runDatabaseConformanceSuite(new InMemoryDatabaseAdapter());
    assert.equal(dbSuite.passed, true, JSON.stringify(dbSuite.cases));

    const pg = new PostgresAdapter({ primaryUrl: "postgres://localhost/conformance" });
    try {
      const pgSuite = await runDatabaseConformanceSuite(pg);
      assert.equal(pgSuite.passed, true, JSON.stringify(pgSuite.cases));
    } finally {
      await pg.dispose();
    }

    const cache = new InMemoryCacheAdapter();
    const cacheSuite = await runCacheLockConformanceSuite(cache, cache);
    assert.equal(cacheSuite.passed, true, JSON.stringify(cacheSuite.cases));

    const valkey = new ValkeyAdapter({ nodes: ["valkey://localhost:6379"] });
    const valkeySuite = await runCacheLockConformanceSuite(valkey, valkey);
    assert.equal(valkeySuite.passed, true, JSON.stringify(valkeySuite.cases));

    const brokerSuite = await runBrokerConformanceSuite(new InMemoryBrokerAdapter());
    assert.equal(brokerSuite.passed, true, JSON.stringify(brokerSuite.cases));

    const nats = new NatsBrokerAdapter({ servers: ["nats://localhost:4222"] });
    const natsSuite = await runBrokerConformanceSuite(nats);
    assert.equal(natsSuite.passed, true, JSON.stringify(natsSuite.cases));

    const memCryptoSuite = await runCryptoConformanceSuite(new InMemoryPqcCryptoAdapter(), cache);
    assert.equal(memCryptoSuite.passed, true, JSON.stringify(memCryptoSuite.cases));

    const nodeCrypto = new NodePqcCryptoAdapter({
      kmsBackend: "aws-kms",
      rootKeyId: "kms/conformance-root",
      mode: "pqc-preferred",
      allowNode22Shim: true,
      profiles: {
        tokenSigning: { algorithm: "ML-DSA-65", opaqueFallbackThresholdBytes: 4096 },
        auditSigning: { algorithm: "SLH-DSA-SHA2-128s" },
        fieldEncryption: { kem: "ML-KEM-768", cipher: "AES-256-GCM", rotationDays: 90 },
      },
    });
    try {
      const nodeCryptoSuite = await runCryptoConformanceSuite(nodeCrypto, cache);
      assert.equal(nodeCryptoSuite.passed, true, JSON.stringify(nodeCryptoSuite.cases));
    } finally {
      nodeCrypto.dispose();
    }

    const redactionSuite = runRedactionFuzzSuite(250, { seed: 42 });
    assert.equal(redactionSuite.passed, true, JSON.stringify(redactionSuite.cases));

    const pingContract = defineContract({
      protocol: "http",
      method: "GET",
      path: "/v1/health/:name",
      auth: { required: false, public: true, auditJustification: "Conformance health probe" },
      input: schema.object({ name: schema.string() }),
      output: schema.object({ ok: schema.boolean(), echo: schema.string() }),
      errors: [] as const,
    });
    const catalog = defineServiceCatalog("health", {
      version: "1.0.0",
      operations: { ping: pingContract },
    });
    const controller = defineController({
      contract: pingContract,
      inject: {},
      handle: async ({ input }) => {
        await Promise.resolve();
        return ok({ ok: true, echo: input.name });
      },
    });
    const testEnv = createTestRuntime({ controllers: [controller] });
    await testEnv.runtime.start();
    try {
      const rpcSuite = await runRpcConformanceSuite({
        catalog,
        runtime: testEnv.runtime,
        sampleOperation: "ping",
        sampleParams: { name: "voloux" },
      });
      assert.equal(rpcSuite.passed, true, JSON.stringify(rpcSuite.cases));
    } finally {
      await testEnv.runtime.stop();
    }
  });
});
