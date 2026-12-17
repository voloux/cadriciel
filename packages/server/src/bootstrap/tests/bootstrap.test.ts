import assert from "node:assert/strict";
import process from "node:process";
import { describe, it } from "node:test";

import { defineContract } from "../../../dist/api-contract/index.js";
import {
  bootstrapPlatform,
  createTestRuntime,
  EventLoopLagMonitor,
  GracefulShutdownCoordinator,
  PlatformRuntime,
  PreflightPipeline,
  WorkloadIdentityDetector,
} from "../../../dist/bootstrap/index.js";
import { defineController } from "../../../dist/controller/index.js";
import { InMemoryPqcCryptoAdapter } from "../../../dist/crypto/index.js";
import {
  InMemoryBrokerAdapter,
  InMemoryCacheAdapter,
  InMemoryDatabaseAdapter,
  InMemoryTransportAdapter,
} from "../../../dist/database-cache/index.js";
import { createToken, DiContainer } from "../../../dist/di/index.js";
import { DeterministicClock } from "../../../dist/domain/index.js";
import { AmbientContextStore } from "../../../dist/execution-context/index.js";
import { InMemoryTelemetryAdapter } from "../../../dist/observability/index.js";
import { err, ok, transientFault } from "../../../dist/result-pipeline/index.js";
import { schema } from "../../../dist/schema-engine/index.js";
import { defineService } from "../../../dist/service/index.js";

import type { TransportPort } from "../../../dist/ports/index.js";

function makeHealthyPreflightDeps() {
  const ambient = new AmbientContextStore();
  return {
    container: new DiContainer(ambient),
    database: new InMemoryDatabaseAdapter(),
    cache: new InMemoryCacheAdapter(),
    broker: new InMemoryBrokerAdapter(),
    crypto: new InMemoryPqcCryptoAdapter(),
    transport: new InMemoryTransportAdapter(),
  };
}

void describe("Bootstrap Module", () => {
  void describe("WorkloadIdentityDetector", () => {
    void it("detects AWS, GCP, Azure, Kubernetes/Vault, local, ignores empty values, and enforces strictWorkloadMarkers", () => {
      assert.equal(
        WorkloadIdentityDetector.detect({
          AWS_WEB_IDENTITY_TOKEN_FILE: "/var/run/secrets/eks/token",
        }).provider,
        "aws",
      );
      assert.equal(WorkloadIdentityDetector.detect({ K_SERVICE: "payments" }).provider, "gcp");
      assert.equal(
        WorkloadIdentityDetector.detect({ GOOGLE_CLOUD_PROJECT: "my-proj" }).provider,
        "gcp",
      );
      assert.equal(
        WorkloadIdentityDetector.detect({ AZURE_FEDERATED_TOKEN_FILE: "/tmp/az-tok" }).provider,
        "azure",
      );
      assert.equal(
        WorkloadIdentityDetector.detect({ KUBERNETES_SERVICE_HOST: "10.0.0.1" }).provider,
        "kubernetes-vault",
      );
      assert.equal(
        WorkloadIdentityDetector.detect({ VAULT_ADDR: "https://vault.internal" }).provider,
        "kubernetes-vault",
      );
      assert.equal(WorkloadIdentityDetector.detect({}).provider, "local");

      // Empty / whitespace env vars must be ignored
      assert.equal(
        WorkloadIdentityDetector.detect({
          AWS_WEB_IDENTITY_TOKEN_FILE: "   ",
          K_SERVICE: "",
          AZURE_FEDERATED_TOKEN_FILE: "\t",
          VAULT_ADDR: " ",
        }).provider,
        "local",
      );

      // strictWorkloadMarkers ignores GOOGLE_CLOUD_PROJECT alone but honors K_SERVICE
      assert.equal(
        WorkloadIdentityDetector.detect(
          { GOOGLE_CLOUD_PROJECT: "dev-laptop-project" },
          { strictWorkloadMarkers: true },
        ).provider,
        "local",
      );
      assert.equal(
        WorkloadIdentityDetector.detect(
          { GOOGLE_CLOUD_PROJECT: "prod-proj", K_SERVICE: "orders-api" },
          { strictWorkloadMarkers: true },
        ).provider,
        "gcp",
      );
    });
  });

  void describe("PreflightPipeline", () => {
    void it("runs all 5 core steps + customChecks, supports fail-fast vs collect-all, isolates throws, and enforces stepTimeoutMs", async () => {
      // 1. All 5 steps + customCheck passing
      const healthy = makeHealthyPreflightDeps();
      const passReport = await PreflightPipeline.run({
        ...healthy,
        customChecks: [
          {
            name: "license-check",
            run: async () => {
              await Promise.resolve();
              return ok(undefined);
            },
          },
        ],
      });
      assert.equal(passReport.ok, true);
      assert.deepEqual(
        passReport.steps.map((s) => s.step),
        [
          "config-and-secrets",
          "runtime-openssl-audit",
          "di-and-capabilities",
          "connectivity-and-schema",
          "crypto-self-test",
          "license-check",
        ],
      );

      // 2. fail-fast stops at first failing step vs collect-all runs every step & isolates throwing adapter
      const broken = makeHealthyPreflightDeps();
      class ThrowingPingDatabase extends InMemoryDatabaseAdapter {
        override async ping(): Promise<never> {
          await Promise.resolve();
          throw new Error("socket reset by peer");
        }
      }
      const throwingDb = new ThrowingPingDatabase();
      const failFast = await PreflightPipeline.run({
        ...broken,
        database: throwingDb,
        configErrors: ["missing DB_URL"],
        mode: "fail-fast",
      });
      assert.equal(failFast.ok, false);
      assert.equal(failFast.steps.length, 1);
      assert.equal(failFast.steps[0]?.step, "config-and-secrets");

      const collectAll = await PreflightPipeline.run({
        ...broken,
        database: throwingDb,
        configErrors: ["missing DB_URL"],
        mode: "collect-all",
        customChecks: [
          {
            name: "failing-custom",
            run: async () => {
              await Promise.resolve();
              return err(transientFault("CUSTOM_DOWN", "custom check failed"));
            },
          },
        ],
      });
      assert.equal(collectAll.ok, false);
      assert.equal(collectAll.steps.length, 6);
      const connStep = collectAll.steps.find((s) => s.step === "connectivity-and-schema");
      assert.ok(connStep !== undefined);
      assert.equal(connStep.passed, false);
      assert.equal(connStep.message.includes("socket reset by peer"), true);
      const customStep = collectAll.steps.find((s) => s.step === "failing-custom");
      assert.equal(customStep?.passed, false);

      // 3. stepTimeoutMs aborts hung step cleanly
      let receivedAbort = false;
      const timeoutReport = await PreflightPipeline.run({
        ...makeHealthyPreflightDeps(),
        stepTimeoutMs: 25,
        customChecks: [
          {
            name: "hung-check",
            run: async (signal) =>
              new Promise((resolve) => {
                signal?.addEventListener("abort", () => {
                  receivedAbort = true;
                  resolve(err(transientFault("ABORTED", "aborted")));
                });
              }),
          },
        ],
      });
      assert.equal(timeoutReport.ok, false);
      assert.equal(receivedAbort, true);
      const hungStep = timeoutReport.steps.find((s) => s.step === "hung-check");
      assert.ok(hungStep !== undefined);
      assert.equal(hungStep.passed, false);
      assert.equal(hungStep.message.includes("timed out after 25ms"), true);
    });
  });

  void describe("EventLoopLagMonitor", () => {
    void it("handles start/stop idempotency, threshold clamping, reset/getSnapshot, and unref'd timer", () => {
      const clampedNaN = new EventLoopLagMonitor(Number.NaN, { resetIntervalMs: 60_000 });
      assert.equal(clampedNaN.getSnapshot().thresholdMs, 100);
      const clampedLow = new EventLoopLagMonitor(-5, { resetIntervalMs: 60_000 });
      assert.equal(clampedLow.getSnapshot().thresholdMs, 1);

      assert.equal(clampedNaN.isRunning(), false);
      clampedNaN.start();
      clampedNaN.start(); // idempotent
      assert.equal(clampedNaN.isRunning(), true);

      clampedNaN.setForcedOverloadForTesting(true);
      assert.equal(clampedNaN.isOverloaded(), true);
      assert.equal(clampedNaN.getSnapshot().isOverloaded, true);

      clampedNaN.setForcedOverloadForTesting(false);
      clampedNaN.reset();
      const snap = clampedNaN.getSnapshot();
      assert.equal(snap.minMs >= 0, true);
      assert.equal(snap.p99Ms >= 0, true);

      clampedNaN.stop();
      clampedNaN.stop(); // idempotent
      assert.equal(clampedNaN.isRunning(), false);
    });
  });

  void describe("GracefulShutdownCoordinator", () => {
    void it("executes 5-step order with hooks, shares concurrent shutdown promise, isolates errors, and manages signals", async () => {
      const order: string[] = [];
      const ambient = new AmbientContextStore();
      const container = new DiContainer(ambient);
      const depToken = createToken<string>("dep");
      container.register({
        token: depToken,
        lifecycle: "singleton",
        factory: () => "res",
        dispose: async () => {
          await Promise.resolve();
          order.push("di-disposed");
        },
      });
      container.resolve(depToken);

      const transport = new InMemoryTransportAdapter();
      const broker = new InMemoryBrokerAdapter();
      const telemetry = new InMemoryTelemetryAdapter();
      const lagMonitor = new EventLoopLagMonitor(100);
      lagMonitor.start();

      const coordinator = new GracefulShutdownCoordinator({
        transport,
        broker,
        outboxRelay: {
          pause: () => {
            order.push("outbox-paused");
          },
          stop: async () => {
            await Promise.resolve();
            order.push("outbox-stopped");
          },
        },
        telemetry,
        container,
        lagMonitor,
        hooks: [
          {
            name: "flush-custom-buffer",
            run: async () => {
              await Promise.resolve();
              order.push("custom-hook");
            },
          },
        ],
      });

      const baseCount = process.listenerCount("SIGUSR2");
      const unregister = coordinator.registerSignals(["SIGUSR2"]);
      assert.equal(process.listenerCount("SIGUSR2"), baseCount + 1);
      unregister();
      assert.equal(process.listenerCount("SIGUSR2"), baseCount);

      // Concurrent shutdown() calls share the underlying shutdown execution
      const [seq1, seq2] = await Promise.all([coordinator.shutdown(), coordinator.shutdown()]);
      assert.equal(seq1, seq2);
      const seq = seq1;
      assert.deepEqual(seq, [
        "readiness-failed",
        "ingress-drained",
        "queues-paused",
        "flush-custom-buffer",
        "telemetry-flushed",
        "resources-disposed",
      ]);
      assert.deepEqual(order, ["outbox-stopped", "custom-hook", "di-disposed"]);
      assert.equal(lagMonitor.isRunning(), false);

      // Stage error isolation: throwing transport.stop and telemetry.flush still run container.dispose
      let disposedAfterErrors = false;
      const errContainer = new DiContainer(new AmbientContextStore());
      const tok2 = createToken<string>("dep2");
      errContainer.register({
        token: tok2,
        lifecycle: "singleton",
        factory: () => "v",
        dispose: async () => {
          await Promise.resolve();
          disposedAfterErrors = true;
        },
      });
      errContainer.resolve(tok2);

      const stageErrors: string[] = [];
      const faultyTransport: TransportPort = {
        name: "faulty-transport",
        capabilities: {},
        registerRoute: () => undefined,
        registerStreamRoute: () => undefined,
        setReadiness: () => undefined,
        start: async () => {
          await Promise.resolve();
          return ok(undefined);
        },
        stop: async () => {
          await Promise.resolve();
          throw new Error("drain boom");
        },
        getAddress: () => null,
      };
      class ThrowingFlushTelemetry extends InMemoryTelemetryAdapter {
        override async flush(): Promise<never> {
          await Promise.resolve();
          throw new Error("flush boom");
        }
      }
      const faultyCoordinator = new GracefulShutdownCoordinator({
        transport: faultyTransport,
        broker: new InMemoryBrokerAdapter(),
        outboxRelay: { pause: () => undefined },
        telemetry: new ThrowingFlushTelemetry(),
        container: errContainer,
        lagMonitor: new EventLoopLagMonitor(100),
        onStageError: (stage) => {
          stageErrors.push(stage);
        },
      });
      const isolatedSeq = await faultyCoordinator.shutdown();
      assert.equal(disposedAfterErrors, true);
      assert.ok(isolatedSeq.includes("resources-disposed"));
      assert.deepEqual(stageErrors, ["ingress-drained", "telemetry-flushed"]);
    });
  });

  void describe("PlatformRuntime, bootstrapPlatform, and createTestRuntime", () => {
    void it("enforces lifecycle state machine, rolls back on transport failure, validates multi-adapter capabilities, and enforces stream auth", async () => {
      // 1. Multi-adapter capability check & stream auth enforcement via createTestRuntime
      const customClock = new DeterministicClock(1_700_000_000_000, 5000);
      const multiCapService = defineService({
        name: "multi-cap-svc",
        inject: {},
        requiredCapabilities: ["acidTransactions", "fifoQueues", "pqcSigning"],
        methods: () => ({ ping: () => ok("pong") }),
      });

      let streamInvocations = 0;
      const sseContract = defineContract({
        protocol: "sse",
        path: "/v1/alerts",
        auth: { required: true },
        input: schema.object({}),
        output: schema.object({ seq: schema.int() }),
        errors: [] as const,
      });
      const sseController = defineController({
        contract: sseContract,
        inject: {},
        handle: async () => {
          await Promise.resolve();
          return ok({ seq: 0 });
        },
        async *stream() {
          streamInvocations += 1;
          await Promise.resolve();
          yield { seq: 1 };
        },
      });

      const harness = createTestRuntime({
        clock: customClock,
        services: [multiCapService],
        controllers: [sseController],
      });

      assert.equal(harness.runtime.state, "idle");
      assert.equal(harness.runtime.clock, customClock);
      assert.equal(harness.clock, customClock);
      // Verify cache received the custom clock
      await harness.cache.set("k1", "v1", { ttlMs: 100 });
      customClock.advanceBy(200);
      const expiredCache = await harness.cache.get("k1");
      assert.equal(expiredCache.ok, true);
      assert.equal(expiredCache.value, null);

      // Concurrent start() shares execution and transitions idle -> starting -> running
      const startA = harness.runtime.start();
      assert.equal(harness.runtime.state, "starting");
      const startB = harness.runtime.start();
      const [startRes, startResB] = await Promise.all([startA, startB]);
      assert.equal(startRes, startResB);
      assert.equal(startRes.ok, true);
      assert.equal(harness.runtime.state, "running");

      // Unauthenticated SSE stream is rejected through executeStream() without calling controller.stream()
      const unauthEvents: unknown[] = [];
      for await (const evt of harness.transport.dispatchStream({
        protocol: "sse",
        method: "GET",
        path: "/v1/alerts",
        headers: {},
        query: {},
        params: {},
        body: undefined,
        rawBodyBytes: 0,
        remoteIp: "127.0.0.1",
        signal: new AbortController().signal,
      })) {
        unauthEvents.push(evt);
      }
      assert.equal(streamInvocations, 0);
      assert.equal(unauthEvents.length, 1);
      const errBody = unauthEvents[0];
      assert.ok(typeof errBody === "object" && errBody !== null && "faultClass" in errBody);
      assert.equal(errBody.faultClass, "AuthorizationFault");

      // Authenticated SSE stream passes auth and yields event
      const nowSec = Math.floor(customClock.nowMs() / 1000);
      const tokenRes = await harness.runtime.tokenCodec.issue(
        {
          sub: "usr-1",
          tenantId: "tenant-1",
          scopes: [],
          roles: ["user"],
          iat: nowSec,
          exp: nowSec + 300,
        },
        { nowSec },
      );
      assert.equal(tokenRes.ok, true);
      const authEvents: unknown[] = [];
      for await (const evt of harness.transport.dispatchStream({
        protocol: "sse",
        method: "GET",
        path: "/v1/alerts",
        headers: { authorization: `Bearer ${tokenRes.value.token}` },
        query: {},
        params: {},
        body: undefined,
        rawBodyBytes: 0,
        remoteIp: "127.0.0.1",
        signal: new AbortController().signal,
      })) {
        authEvents.push(evt);
      }
      assert.equal(streamInvocations, 1);
      assert.deepEqual(authEvents, [{ seq: 1 }]);

      // Stop transitions running -> stopping -> stopped; restarting afterwards fails with RUNTIME_STOPPED
      const [stopSeqA, stopSeqB] = await Promise.all([
        harness.runtime.stop(),
        harness.runtime.stop(),
      ]);
      assert.equal(stopSeqA, stopSeqB);
      assert.equal(harness.runtime.state, "stopped");
      const restartRes = await harness.runtime.start();
      assert.equal(restartRes.ok, false);
      assert.equal(restartRes.error.code, "RUNTIME_STOPPED");

      // 2. Rollback cleanup when transport.start() fails
      const failingTransport: TransportPort = {
        name: "failing-transport",
        capabilities: { tls13HybridPqc: true },
        registerRoute: () => undefined,
        registerStreamRoute: () => undefined,
        setReadiness: () => undefined,
        start: async () => {
          await Promise.resolve();
          return err(transientFault("EADDRINUSE", "Port 8080 already in use"));
        },
        stop: async () => {
          await Promise.resolve();
        },
        getAddress: () => null,
      };
      const rollbackRuntime = new PlatformRuntime({
        service: { name: "rollback-svc", version: "1.0.0", environment: "test" },
        database: new InMemoryDatabaseAdapter(),
        cache: new InMemoryCacheAdapter(),
        broker: new InMemoryBrokerAdapter(),
        crypto: new InMemoryPqcCryptoAdapter(),
        transport: failingTransport,
        telemetry: new InMemoryTelemetryAdapter(),
        outboxRelay: { autoStart: true, pollIntervalMs: 5000 },
        controllers: [],
      });
      const failedStart = await rollbackRuntime.start();
      assert.equal(failedStart.ok, false);
      assert.equal(failedStart.error.code, "EADDRINUSE");
      assert.equal(rollbackRuntime.state, "idle");
      assert.equal(rollbackRuntime.lagMonitor.isRunning(), false);

      // 3. bootstrapPlatform wires config + adapters and rejects unknown adapter type
      const booted = await bootstrapPlatform({
        serviceName: "orders",
        env: {},
        controllers: [],
        adapters: {
          database: { memory: () => new InMemoryDatabaseAdapter() },
          cache: { memory: () => new InMemoryCacheAdapter() },
          broker: { memory: () => new InMemoryBrokerAdapter() },
          crypto: { memory: () => new InMemoryPqcCryptoAdapter() },
          transport: { memory: () => new InMemoryTransportAdapter() },
        },
      });
      assert.equal(booted.identity.provider, "local");
      assert.equal(booted.runtime.config.service.name, "orders");

      await assert.rejects(
        async () =>
          bootstrapPlatform({
            serviceName: "orders",
            env: { adapters__database__type: "postgres" },
            controllers: [],
            adapters: {
              database: { memory: () => new InMemoryDatabaseAdapter() },
              cache: { memory: () => new InMemoryCacheAdapter() },
              broker: { memory: () => new InMemoryBrokerAdapter() },
              crypto: { memory: () => new InMemoryPqcCryptoAdapter() },
              transport: { memory: () => new InMemoryTransportAdapter() },
            },
          }),
        /unregistered database adapter type "postgres"/,
      );
    });
  });
});
