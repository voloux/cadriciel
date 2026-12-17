import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { defineContract, defineServiceCatalog } from "../../../dist/api-contract/index.js";
import { createTestRuntime } from "../../../dist/bootstrap/index.js";
import {
  runBrokerConformanceSuite,
  runCacheLockConformanceSuite,
  runCryptoConformanceSuite,
  runDatabaseConformanceSuite,
  runRedactionFuzzSuite,
  runRpcConformanceSuite,
} from "../../../dist/conformance/index.js";
import { defineController } from "../../../dist/controller/index.js";
import { InMemoryPqcCryptoAdapter } from "../../../dist/crypto/index.js";
import {
  InMemoryBrokerAdapter,
  InMemoryCacheAdapter,
  InMemoryDatabaseAdapter,
} from "../../../dist/database-cache/index.js";
import { DeterministicClock } from "../../../dist/domain/index.js";
import { domainConflict, err, ok } from "../../../dist/result-pipeline/index.js";
import { schema } from "../../../dist/schema-engine/index.js";

import type { LockHandle } from "../../../dist/ports/index.js";
import type { PlatformFault, Result } from "../../../dist/result-pipeline/index.js";

void describe("Conformance Module", () => {
  void describe("Database, Cache/Lock, and Broker Conformance Suites", () => {
    void it("pass repeatably on healthy adapters when run twice sequentially on the same instance", async () => {
      const db = new InMemoryDatabaseAdapter();
      const dbRun1 = await runDatabaseConformanceSuite(db);
      const dbRun2 = await runDatabaseConformanceSuite(db);
      assert.equal(dbRun1.passed, true);
      assert.equal(dbRun2.passed, true);
      assert.equal(dbRun1.cases.length, 6);
      assert.equal(dbRun2.cases.length, 6);

      const clock = new DeterministicClock(1_700_000_000_000, 1000);
      const cache = new InMemoryCacheAdapter(clock);
      const cacheRun1 = await runCacheLockConformanceSuite(cache, cache, { clock, seed: 42 });
      const cacheRun2 = await runCacheLockConformanceSuite(cache, cache, { clock, seed: 42 });
      assert.equal(cacheRun1.passed, true);
      assert.equal(cacheRun2.passed, true);
      assert.equal(cacheRun1.cases.length, 3);
      assert.equal(cacheRun2.cases.length, 3);

      const broker = new InMemoryBrokerAdapter();
      const brokerRun1 = await runBrokerConformanceSuite(broker, { clock });
      const brokerRun2 = await runBrokerConformanceSuite(broker, { clock });
      assert.equal(brokerRun1.passed, true);
      assert.equal(brokerRun2.passed, true);
      assert.equal(brokerRun1.cases.length, 3);
      assert.equal(brokerRun2.cases.length, 3);

      await db.dispose();
      await cache.dispose();
      await broker.dispose();
    });

    void it("detects faulty database, cache/lock, and broker adapters with actionable detail and zero leaked locks or subscriptions", async () => {
      // 1. Faulty database: ignores AbortSignal and throws on update
      class FaultyDatabase extends InMemoryDatabaseAdapter {
        override async findById(
          collection: string,
          id: string,
          options?: { readonly tenantId?: string; readonly signal?: AbortSignal },
        ) {
          return super.findById(
            collection,
            id,
            options?.tenantId === undefined ? {} : { tenantId: options.tenantId },
          );
        }

        override async update(): Promise<never> {
          await Promise.resolve();
          throw new Error("simulated DB write crash");
        }
      }
      const badDb = new FaultyDatabase();
      const dbRes = await runDatabaseConformanceSuite(badDb);
      assert.equal(dbRes.passed, false);
      const abortCase = dbRes.cases.find((c) => c.name === "abort-signal-cancellation");
      assert.ok(abortCase !== undefined);
      assert.equal(abortCase.passed, false);
      assert.ok((abortCase.detail ?? "").includes("QUERY_ABORTED"));
      const occCase = dbRes.cases.find((c) => c.name === "optimistic-concurrency");
      assert.ok(occCase !== undefined);
      assert.equal(occCase.passed, false);
      assert.ok((occCase.detail ?? "").includes("simulated DB write crash"));

      // 2. Faulty lock: throws on second acquire after first lock held -> first lock must still be released
      let releasedCount = 0;
      let acquireAttempts = 0;
      class FaultyLockCache extends InMemoryCacheAdapter {
        override async acquire(
          key: string,
          options: { readonly ttlMs: number; readonly ownerId: string },
        ): Promise<Result<LockHandle | null, PlatformFault>> {
          acquireAttempts += 1;
          if (acquireAttempts === 2) {
            throw new Error("lock contention transport crash");
          }
          const base = await super.acquire(key, options);
          if (!base.ok || base.value === null) {
            return base;
          }
          const inner = base.value;
          return ok({
            resourceKey: inner.resourceKey,
            ownerId: inner.ownerId,
            fencingToken: inner.fencingToken,
            expiresAtMonotonicMs: inner.expiresAtMonotonicMs,
            renew: async (ttlMs) => inner.renew(ttlMs),
            release: async () => {
              releasedCount += 1;
              return inner.release();
            },
          });
        }
      }
      const badLockCache = new FaultyLockCache();
      const cacheRes = await runCacheLockConformanceSuite(badLockCache, badLockCache);
      assert.equal(cacheRes.passed, false);
      const lockCase = cacheRes.cases.find((c) => c.name === "distributed-lock-and-fencing");
      assert.ok(lockCase !== undefined);
      assert.equal(lockCase.passed, false);
      assert.ok((lockCase.detail ?? "").includes("lock contention transport crash"));
      assert.equal(releasedCount, 1);

      // 3. Faulty broker: tracks active subscriptions and fails replayDlq -> zero leaked subscriptions
      let activeSubs = 0;
      class FaultyBroker extends InMemoryBrokerAdapter {
        override subscribe(
          topic: string,
          handler: Parameters<InMemoryBrokerAdapter["subscribe"]>[1],
        ): () => void {
          activeSubs += 1;
          const unsub = super.subscribe(topic, handler);
          return () => {
            activeSubs -= 1;
            unsub();
          };
        }

        override async replayDlq(): Promise<Result<boolean, PlatformFault>> {
          await Promise.resolve();
          return ok(false);
        }
      }
      const badBroker = new FaultyBroker();
      const brokerRes = await runBrokerConformanceSuite(badBroker);
      assert.equal(brokerRes.passed, false);
      const dlqCase = brokerRes.cases.find((c) => c.name === "poison-pill-dlq-and-replay");
      assert.ok(dlqCase !== undefined);
      assert.equal(dlqCase.passed, false);
      assert.ok((dlqCase.detail ?? "").includes("replayedOk=false"));
      assert.equal(activeSubs, 0);
    });
  });

  void describe("Crypto, RPC, and Redaction Conformance Suites", () => {
    void it("passes Crypto and RPC suites on healthy adapters and detects faulty adapters cleanly", async () => {
      // Healthy crypto suite
      const healthyCrypto = new InMemoryPqcCryptoAdapter();
      const healthyCache = new InMemoryCacheAdapter();
      const cryptoPass = await runCryptoConformanceSuite(healthyCrypto, healthyCache);
      assert.equal(cryptoPass.passed, true);
      assert.equal(cryptoPass.cases.length, 5);

      // Faulty crypto: ignores AAD on decrypt & throws on selfTest
      class FaultyCrypto extends InMemoryPqcCryptoAdapter {
        override async selfTest(): Promise<never> {
          await Promise.resolve();
          throw new Error("HSM unreachable");
        }

        override async encryptEnvelope(profile: string, plaintext: Uint8Array) {
          return super.encryptEnvelope(profile, plaintext);
        }

        override async decryptEnvelope(
          profile: string,
          envelope: Parameters<InMemoryPqcCryptoAdapter["decryptEnvelope"]>[1],
        ) {
          return super.decryptEnvelope(profile, envelope);
        }
      }
      const cryptoFail = await runCryptoConformanceSuite(new FaultyCrypto());
      assert.equal(cryptoFail.passed, false);
      const selfCase = cryptoFail.cases.find((c) => c.name === "crypto-self-test");
      assert.ok(selfCase !== undefined);
      assert.equal(selfCase.passed, false);
      assert.ok((selfCase.detail ?? "").includes("HSM unreachable"));
      const aadCase = cryptoFail.cases.find((c) => c.name === "envelope-aad-mismatch-rejection");
      assert.ok(aadCase !== undefined);
      assert.equal(aadCase.passed, false);
      assert.ok((aadCase.detail ?? "").includes("wrongAadRejected=false"));

      // Healthy RPC suite
      const greetContract = defineContract({
        protocol: "http",
        method: "POST",
        path: "/v1/greet",
        auth: { required: false, public: true, auditJustification: "conformance test" },
        input: schema.object({ name: schema.string() }),
        output: schema.object({ greeting: schema.string() }),
        errors: ["BadName"] as const,
      });
      const greetController = defineController({
        contract: greetContract,
        inject: {},
        handle: async ({ input }) => {
          await Promise.resolve();
          if (input.name === "bad") {
            return err(domainConflict("BadName", "bad name"));
          }
          return ok({ greeting: `hello ${input.name}` });
        },
      });
      const catalog = defineServiceCatalog("greeter", {
        version: "1.0.0",
        operations: { greet: greetContract },
      });
      const harness = createTestRuntime({ controllers: [greetController] });
      const started = await harness.runtime.start();
      assert.equal(started.ok, true);

      try {
        const rpcPass = await runRpcConformanceSuite({
          catalog,
          runtime: harness.runtime,
          sampleOperation: "greet",
          sampleParams: { name: "world" },
          errorCase: { operation: "greet", params: { name: "bad" }, expectedCode: "BadName" },
        });
        assert.equal(rpcPass.passed, true);
        assert.equal(rpcPass.cases.length, 3);

        // Faulty RPC: missing sampleOperation fails cleanly with actionable detail
        const rpcFail = await runRpcConformanceSuite({
          catalog,
          runtime: harness.runtime,
          sampleOperation: "nonExistentOp",
          sampleParams: {},
        });
        assert.equal(rpcFail.passed, false);
        const wireCase = rpcFail.cases.find((c) => c.name === "wire-serialization-round-trip");
        assert.ok(wireCase !== undefined);
        assert.equal(wireCase.passed, false);
        assert.ok((wireCase.detail ?? "").includes('Operation "nonExistentOp" not found'));
      } finally {
        await harness.runtime.stop();
      }
    });

    void it("runs Redaction Fuzz suite deterministically with seed and fails cleanly on invalid iterations", () => {
      const runA = runRedactionFuzzSuite(25, { seed: 1337 });
      const runB = runRedactionFuzzSuite(25, { seed: 1337 });
      assert.equal(runA.passed, true);
      assert.deepEqual(runA, runB);
      assert.equal(runA.cases.length, 2);
      assert.ok((runA.cases[0]?.detail ?? "").includes("seed=1337"));

      for (const badIterations of [0, -10, 2.5, Number.NaN]) {
        const invalidRes = runRedactionFuzzSuite(badIterations);
        assert.equal(invalidRes.passed, false);
        assert.ok((invalidRes.cases[0]?.detail ?? "").includes("must be a positive integer"));
      }
    });
  });
});
