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

void describe("Adapter Behavioral Conformance Suites (Section 5.4 & 7.2)", () => {
  void it("passes all six shared black-box conformance suites", async () => {
    const dbSuite = await runDatabaseConformanceSuite(new InMemoryDatabaseAdapter());
    assert.equal(dbSuite.passed, true, JSON.stringify(dbSuite.cases));

    const pg = new PostgresAdapter({ primaryUrl: "postgres://localhost/conformance" });
    const pgSuite = await runDatabaseConformanceSuite(pg);
    assert.equal(pgSuite.passed, true, JSON.stringify(pgSuite.cases));
    await pg.dispose();

    const cache = new InMemoryCacheAdapter();
    const cacheSuite = await runCacheLockConformanceSuite(cache, cache);
    assert.equal(cacheSuite.passed, true, JSON.stringify(cacheSuite.cases));

    const valkey = new ValkeyAdapter({ nodes: ["valkey://localhost:6379"] });
    const valkeySuite = await runCacheLockConformanceSuite(valkey, valkey);
    assert.equal(valkeySuite.passed, true, JSON.stringify(valkeySuite.cases));

    const brokerSuite = await runBrokerConformanceSuite(new InMemoryBrokerAdapter());
    assert.equal(brokerSuite.passed, true, JSON.stringify(brokerSuite.cases));

    const cryptoSuite = await runCryptoConformanceSuite(new InMemoryPqcCryptoAdapter(), cache);
    assert.equal(cryptoSuite.passed, true, JSON.stringify(cryptoSuite.cases));

    const redactionSuite = runRedactionFuzzSuite(250);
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
    const rpcSuite = await runRpcConformanceSuite({
      catalog,
      runtime: testEnv.runtime,
      sampleOperation: "ping",
      sampleParams: { name: "voloux" },
    });
    await testEnv.runtime.stop();
    assert.equal(rpcSuite.passed, true, JSON.stringify(rpcSuite.cases));
  });
});
