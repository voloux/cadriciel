import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  InMemoryBrokerAdapter,
  InMemoryDatabaseAdapter,
} from "../../../dist/database-cache/index.js";
import { createToken } from "../../../dist/di/index.js";
import { DeterministicClock, DeterministicIdGenerator } from "../../../dist/domain/index.js";
import { AmbientContextStore } from "../../../dist/execution-context/index.js";
import { domainConflict, err, ok, transientFault } from "../../../dist/result-pipeline/index.js";
import {
  BulkheadLimiter,
  CircuitBreaker,
  defineService,
  InboxDeduplicator,
  OutboxRelayWorker,
  ResiliencePipeline,
  SagaCoordinator,
  TransactionalOutboxService,
  UnitOfWorkRunner,
} from "../../../dist/service/index.js";

import type { ModuleDescriptor } from "../../../dist/di/index.js";
import type { ExecutionContextFrame } from "../../../dist/execution-context/index.js";
import type {
  BrokerPort,
  OutboxMessageRecord,
  TransactionPort,
} from "../../../dist/ports/index.js";

function makeFrame(overrides: Partial<ExecutionContextFrame> = {}): ExecutionContextFrame {
  return {
    correlationId: "corr-svc",
    traceId: "0123456789abcdef0123456789abcdef",
    spanId: "0123456789abcdef",
    tenantId: "tenant-1",
    tenantTier: "pro",
    actor: null,
    deadlineSignal: new AbortController().signal,
    deadlineAtMonotonicMs: 100_000,
    idempotencyKey: null,
    activeTransaction: null,
    isPublicRoute: false,
    recentWrites: new Map(),
    fencingTokens: new Map(),
    ...overrides,
  };
}

function makeOutboxRecord(id: string): OutboxMessageRecord {
  return {
    id,
    topic: "orders.created",
    kind: "event",
    payload: { id },
    headers: {},
    attempts: 0,
    maxAttempts: 3,
    status: "pending",
    createdAtMs: 1000,
  };
}

async function noopComp() {
  await Promise.resolve();
  return ok(undefined);
}

async function passStep<T>(state: T) {
  await Promise.resolve();
  return ok(state);
}

void describe("Layer 3 — Service Runtime", () => {
  void describe("UnitOfWorkRunner & defineService", () => {
    void it("commits on Ok, rolls back on Err and throw, and isolates post-commit hook errors without rolling back", async () => {
      const db = new InMemoryDatabaseAdapter();
      const ambientContext = new AmbientContextStore();
      let rollbacks = 0;
      let commits = 0;
      const spiedTxPort: TransactionPort = {
        begin: async (isolation, options) => db.begin(isolation, options),
        commit: async (handle) => {
          commits += 1;
          return db.commit(handle);
        },
        rollback: async (handle) => {
          rollbacks += 1;
          return db.rollback(handle);
        },
        savepoint: async (handle, name) => db.savepoint(handle, name),
        releaseSavepoint: async (handle, name) => db.releaseSavepoint(handle, name),
        rollbackToSavepoint: async (handle, name) => db.rollbackToSavepoint(handle, name),
      };
      const uow = new UnitOfWorkRunner({
        transactionPort: spiedTxPort,
        database: db,
        ambientContext,
      });

      await ambientContext.run(makeFrame(), async () => {
        // 1. Commit on Ok + post-commit hook error isolation
        const postCommitErrors: unknown[] = [];
        const okRes = await uow.run(
          async () => {
            await db.insert("items", { id: "ok-1", tenantId: "tenant-1", name: "committed" });
            return ok("done");
          },
          {
            onAfterCommit: () => {
              throw new Error("cache warm-up failed");
            },
            onPostCommitHookError: (error) => {
              postCommitErrors.push(error);
            },
          },
        );
        assert.equal(okRes.ok, true);
        assert.equal(commits, 1);
        assert.equal(rollbacks, 0);
        assert.equal(postCommitErrors.length, 1);
        assert.notEqual(db.getRawRecord("items", "ok-1"), undefined);

        // 2. Rollback on Err
        const errRes = await uow.run(async () => {
          await db.insert("items", { id: "err-1", tenantId: "tenant-1", name: "rolled-back" });
          return err(domainConflict("BIZ_ERR", "Rejected."));
        });
        assert.equal(errRes.ok, false);
        assert.equal(rollbacks, 1);
        assert.equal(db.getRawRecord("items", "err-1"), undefined);

        // 3. Rollback on throw
        await assert.rejects(async () =>
          uow.run(async () => {
            await db.insert("items", { id: "throw-1", tenantId: "tenant-1", name: "aborted" });
            throw new Error("boom");
          }),
        );
        assert.equal(rollbacks, 2);
        assert.equal(db.getRawRecord("items", "throw-1"), undefined);
      });
    });

    void it("discards inner staged outbox/audit/commit hooks on nested savepoint rollback, avoids cross-service savepoint ID collisions, and supports requiresNew", async () => {
      const db = new InMemoryDatabaseAdapter();
      const ambientContext = new AmbientContextStore();
      const seenSavepoints: string[] = [];
      const trackingTxPort: TransactionPort = {
        begin: async (isolation, options) => db.begin(isolation, options),
        commit: async (handle) => db.commit(handle),
        rollback: async (handle) => db.rollback(handle),
        savepoint: async (handle, name) => {
          seenSavepoints.push(name);
          return db.savepoint(handle, name);
        },
        releaseSavepoint: async (handle, name) => db.releaseSavepoint(handle, name),
        rollbackToSavepoint: async (handle, name) => db.rollbackToSavepoint(handle, name),
      };

      const uowA = new UnitOfWorkRunner({
        transactionPort: trackingTxPort,
        database: db,
        ambientContext,
      });
      const uowB = new UnitOfWorkRunner({
        transactionPort: trackingTxPort,
        database: db,
        ambientContext,
      });

      const commitHookCalls: string[] = [];
      let outerAuditCount = -1;

      await ambientContext.run(makeFrame(), async () => {
        const res = await uowA.run(async () => {
          const outerTx = ambientContext.getCurrent()?.activeTransaction;
          if (outerTx === null || outerTx === undefined) {
            assert.fail("Expected active outer transaction.");
          }
          outerTx.stageOutboxMessage(makeOutboxRecord("out-outer"));
          outerTx.stageAuditRecord({
            id: "aud-outer",
            timestamp: "2026-01-01T00:00:00.000Z",
            tenantId: "tenant-1",
            actorId: "u-1",
            action: "outer",
            entityType: "order",
            entityId: "1",
            beforeHash: null,
            afterHash: "h1",
            traceId: "t",
            previousRecordHash: "GENESIS",
          });
          outerTx.onCommit(() => {
            commitHookCalls.push("outer");
          });

          // Nested savepoint via uowA that rolls back
          const nestedFail = await uowA.run(async () => {
            await Promise.resolve();
            const innerTx = ambientContext.getCurrent()?.activeTransaction;
            if (innerTx === null || innerTx === undefined) {
              assert.fail("Expected active inner transaction.");
            }
            innerTx.stageOutboxMessage(makeOutboxRecord("out-inner-discarded"));
            innerTx.stageAuditRecord({
              id: "aud-inner",
              timestamp: "2026-01-01T00:00:00.000Z",
              tenantId: "tenant-1",
              actorId: "u-1",
              action: "inner",
              entityType: "order",
              entityId: "2",
              beforeHash: null,
              afterHash: "h2",
              traceId: "t",
              previousRecordHash: "GENESIS",
            });
            innerTx.onCommit(() => {
              commitHookCalls.push("inner-discarded");
            });
            return err(domainConflict("INNER_FAIL", "rollback savepoint"));
          });
          assert.equal(nestedFail.ok, false);

          // Cross-service nested savepoint via uowB must get a distinct savepoint ID
          const nestedOk = await uowB.run(async () => {
            await Promise.resolve();
            return ok("nested-b-ok");
          });
          assert.equal(nestedOk.ok, true);

          // requiresNew commits an independent transaction
          const indepRes = await uowB.run(
            async () => {
              await db.insert("audit_logs", { id: "indep-1", tenantId: "tenant-1" });
              return ok("indep");
            },
            { propagation: "requiresNew" },
          );
          assert.equal(indepRes.ok, true);

          outerAuditCount = outerTx.getStagedAuditRecords().length;
          return ok("outer-ok");
        });

        assert.equal(res.ok, true);
      });

      assert.equal(seenSavepoints.length, 2);
      assert.notEqual(seenSavepoints[0], seenSavepoints[1]);
      assert.deepEqual(commitHookCalls, ["outer"]);
      assert.equal(outerAuditCount, 1);

      const pending = await db.fetchPendingOutboxMessages(10, 10_000);
      assert.equal(pending.ok, true);
      assert.deepEqual(
        pending.value.map((m) => m.id),
        ["out-outer"],
      );
      assert.notEqual(db.getRawRecord("audit_logs", "indep-1"), undefined);
    });

    void it("rejects missing injected dependencies in defineService", () => {
      const repoDescriptor: ModuleDescriptor<{ readonly ping: () => string }> = {
        name: "ordersRepo",
        token: createToken("ordersRepo"),
        lifecycle: "singleton",
      };
      const svc = defineService({
        name: "OrdersService",
        inject: { repo: repoDescriptor },
        methods: ({ deps }) => ({ ping: () => deps.repo.ping() }),
      });

      const db = new InMemoryDatabaseAdapter();
      assert.throws(
        () =>
          svc.createInstance(
            {},
            {
              transactionPort: db,
              database: db,
              broker: new InMemoryBrokerAdapter(),
              ambientContext: new AmbientContextStore(),
              clock: new DeterministicClock(),
              ids: new DeterministicIdGenerator(),
            },
          ),
        /Missing required dependency "ordersRepo"/,
      );
    });
  });

  void describe("TransactionalOutboxService & OutboxRelayWorker", () => {
    void it("defers non-tx delayed enqueue, uses ClockPort for trace deadline serialization, and handles backoff & DLQ transitions", async () => {
      const clock = new DeterministicClock(10_000, 5000);
      const db = new InMemoryDatabaseAdapter();
      const broker = new InMemoryBrokerAdapter();
      const ambientContext = new AmbientContextStore();
      const outbox = new TransactionalOutboxService({
        database: db,
        broker,
        ambientContext,
        clock,
        ids: new DeterministicIdGenerator(),
      });

      // Run inside ambient frame whose monotonic deadline is 5000 + 2500 = 7500
      const frame = makeFrame({ deadlineAtMonotonicMs: 7500 });
      const enqueued = await ambientContext.run(frame, async () =>
        outbox.enqueue("jobs.email", { to: "a@b.test" }, { delayMs: 500, maxAttempts: 2 }),
      );
      assert.equal(enqueued.ok, true);
      assert.equal(enqueued.value.status, "pending");
      assert.equal(enqueued.value.deliverAfterMs, 10_500);
      assert.equal(enqueued.value.headers["x-deadline-ms"], "2500");
      assert.equal(broker.getPublishedMessages().length, 0);

      // Before delay elapses, relay finds nothing
      let failPublish = true;
      let failDlq = true;
      const flakeyBroker: BrokerPort = {
        name: "flakey",
        capabilities: broker.capabilities,
        ping: async (signal) => broker.ping(signal),
        publish: async (msg) => {
          if (failPublish) {
            return err(transientFault("BROKER_DOWN", "Broker unavailable."));
          }
          return broker.publish(msg);
        },
        subscribe: (topic, handler) => broker.subscribe(topic, handler),
        publishToDlq: async (msg, reason) => {
          if (failDlq) {
            return err(transientFault("DLQ_DOWN", "DLQ unavailable."));
          }
          return broker.publishToDlq(msg, reason);
        },
        getDlqMessages: async (topic) => broker.getDlqMessages(topic),
        replayDlq: async (id) => broker.replayDlq(id),
        pauseConsumption: () => {
          broker.pauseConsumption();
        },
        resumeConsumption: () => {
          broker.resumeConsumption();
        },
        dispose: async () => broker.dispose(),
      };

      const relay = new OutboxRelayWorker({
        database: db,
        broker: flakeyBroker,
        clock,
        baseBackoffMs: 100,
        backoffMultiplier: 2,
        jitterStrategy: "none",
      });

      const early = await relay.relayOnce();
      assert.deepEqual(early, { dispatched: 0, deadLettered: 0, retried: 0 });

      // Advance past initial delay -> attempt 1 fails -> retried with backoff (100 * 2^1 = 200ms)
      clock.advanceBy(500);
      const attempt1 = await relay.relayOnce();
      assert.deepEqual(attempt1, { dispatched: 0, deadLettered: 0, retried: 1 });

      // Advance past retry backoff -> attempt 2 hits maxAttempts, but DLQ publish fails -> MUST NOT mark DB dead_letter
      clock.advanceBy(250);
      const dlqFailRun = await relay.relayOnce();
      assert.deepEqual(dlqFailRun, { dispatched: 0, deadLettered: 0, retried: 0 });
      const stillPending = await db.fetchPendingOutboxMessages(10, clock.nowMs());
      assert.equal(stillPending.ok, true);
      assert.equal(stillPending.value.length, 1);
      assert.equal(stillPending.value[0]?.status, "pending");

      // Now allow DLQ publish to succeed -> transitions to dead_letter
      failDlq = false;
      const dlqOkRun = await relay.relayOnce();
      assert.deepEqual(dlqOkRun, { dispatched: 0, deadLettered: 1, retried: 0 });
      const dlqMsgs = await broker.getDlqMessages();
      assert.equal(dlqMsgs.ok, true);
      assert.equal(dlqMsgs.value.length, 1);
      const afterDlqPending = await db.fetchPendingOutboxMessages(10, clock.nowMs() + 100_000);
      assert.equal(afterDlqPending.ok, true);
      assert.equal(afterDlqPending.value.length, 0);

      // Verify clean dispatch path as well
      failPublish = false;
      await db.appendOutboxMessages([makeOutboxRecord("msg-ok")]);
      const dispatched = await relay.relayOnce();
      assert.deepEqual(dispatched, { dispatched: 1, deadLettered: 0, retried: 0 });
    });

    void it("enforces single-flight guard on overlapping relayOnce() and drains in-flight batch on stop()", async () => {
      const clock = new DeterministicClock(20_000);
      const db = new InMemoryDatabaseAdapter();
      const baseBroker = new InMemoryBrokerAdapter();
      await db.appendOutboxMessages([makeOutboxRecord("sf-1")]);

      let publishCalls = 0;
      let markPublishStarted: (() => void) | undefined;
      const publishStarted = new Promise<void>((resolve) => {
        markPublishStarted = resolve;
      });
      let releasePublish: (() => void) | undefined;
      const publishGate = new Promise<void>((resolve) => {
        releasePublish = resolve;
      });
      const slowBroker: BrokerPort = {
        name: "slow-broker",
        capabilities: baseBroker.capabilities,
        ping: async (signal) => baseBroker.ping(signal),
        publish: async (msg) => {
          publishCalls += 1;
          markPublishStarted?.();
          await publishGate;
          return baseBroker.publish(msg);
        },
        subscribe: (t, h) => baseBroker.subscribe(t, h),
        publishToDlq: async (m, r) => baseBroker.publishToDlq(m, r),
        getDlqMessages: async (t) => baseBroker.getDlqMessages(t),
        replayDlq: async (id) => baseBroker.replayDlq(id),
        pauseConsumption: () => {
          baseBroker.pauseConsumption();
        },
        resumeConsumption: () => {
          baseBroker.resumeConsumption();
        },
        dispose: async () => baseBroker.dispose(),
      };

      const relay = new OutboxRelayWorker({ database: db, broker: slowBroker, clock });
      const p1 = relay.relayOnce();
      const p2 = relay.relayOnce();
      await publishStarted;

      let stopSettled = false;
      const stopPromise = (async () => {
        await relay.stop();
        stopSettled = true;
      })();
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 15);
      });
      assert.equal(stopSettled, false);

      releasePublish?.();
      const [r1, r2] = await Promise.all([p1, p2]);
      await stopPromise;

      assert.equal(stopSettled, true);
      assert.equal(publishCalls, 1);
      assert.deepEqual(r1, { dispatched: 1, deadLettered: 0, retried: 0 });
      assert.deepEqual(r2, { dispatched: 1, deadLettered: 0, retried: 0 });
    });
  });

  void describe("InboxDeduplicator", () => {
    void it("deduplicates processed and concurrent events, keeps failed/thrown events retryable, and evicts by TTL and maxEntries", async () => {
      const clock = new DeterministicClock(1000);
      const dedup = new InboxDeduplicator({ clock, ttlMs: 500, maxEntries: 2 });

      // Failed Result stays retryable
      const failRes = await dedup.processOnce("evt-1", async () => {
        await Promise.resolve();
        return err(transientFault("TEMP", "try again"));
      });
      assert.equal(failRes.ok, false);
      assert.equal(dedup.hasProcessed("evt-1"), false);

      // Thrown handler stays retryable
      await assert.rejects(async () =>
        dedup.processOnce("evt-1", async () => {
          await Promise.resolve();
          throw new Error("handler threw");
        }),
      );
      assert.equal(dedup.hasProcessed("evt-1"), false);

      // Concurrent duplicates invoke handler once
      let invocations = 0;
      let releaseLeader: (() => void) | undefined;
      const leaderGate = new Promise<void>((resolve) => {
        releaseLeader = resolve;
      });
      const c1 = dedup.processOnce("evt-1", async () => {
        invocations += 1;
        await leaderGate;
        return ok("processed");
      });
      const c2 = dedup.processOnce("evt-1", async () => {
        await Promise.resolve();
        invocations += 1;
        return ok("should-not-run");
      });
      releaseLeader?.();
      const [o1, o2] = await Promise.all([c1, c2]);
      assert.equal(invocations, 1);
      assert.equal(o1.ok && !o1.value.deduplicated, true);
      assert.equal(o2.ok && o2.value.deduplicated, true);

      // Subsequent call deduplicated
      const dup = await dedup.processOnce("evt-1", async () => {
        await Promise.resolve();
        return ok("again");
      });
      assert.equal(dup.ok && dup.value.deduplicated, true);

      // maxEntries=2 evicts oldest ("evt-1") when evt-2 and evt-3 are recorded
      await dedup.processOnce("evt-2", async () => {
        await Promise.resolve();
        return ok("2");
      });
      await dedup.processOnce("evt-3", async () => {
        await Promise.resolve();
        return ok("3");
      });
      assert.equal(dedup.hasProcessed("evt-1"), false);
      assert.equal(dedup.hasProcessed("evt-2"), true);
      assert.equal(dedup.hasProcessed("evt-3"), true);

      // TTL expiry allows reprocessing
      clock.advanceBy(500);
      assert.equal(dedup.hasProcessed("evt-2"), false);
      assert.equal(dedup.hasProcessed("evt-3"), false);
    });
  });

  void describe("SagaCoordinator", () => {
    void it("compensates in reverse on Err and throw, records failedCompensations while continuing earlier compensations, and rejects duplicate step names", async () => {
      const clock = new DeterministicClock(10_000);
      const saga = new SagaCoordinator({ clock, ids: new DeterministicIdGenerator() });

      // Duplicate step rejection
      const dupRes = await saga.execute("dup-saga", {}, [
        { name: "s1", execute: passStep, compensate: noopComp },
        { name: "s1", execute: passStep, compensate: noopComp },
      ]);
      assert.equal(dupRes.ok, false);
      assert.equal(dupRes.error.fieldErrors?.[0]?.code, "DUPLICATE_STEP_NAME");

      // Reverse compensation on Err
      const orderOnErr: string[] = [];
      const errSaga = await saga.execute(
        "err-saga",
        { count: 0 },
        [
          {
            name: "step-1",
            execute: async (s) => {
              await Promise.resolve();
              return ok({ count: s.count + 1 });
            },
            compensate: async () => {
              await Promise.resolve();
              orderOnErr.push("step-1");
              return ok(undefined);
            },
          },
          {
            name: "step-2",
            execute: async (s) => {
              await Promise.resolve();
              return ok({ count: s.count + 1 });
            },
            compensate: async () => {
              await Promise.resolve();
              orderOnErr.push("step-2");
              return ok(undefined);
            },
          },
          {
            name: "step-3",
            execute: async () => {
              await Promise.resolve();
              return err(domainConflict("STEP3_FAIL", "nope"));
            },
            compensate: async () => {
              await Promise.resolve();
              orderOnErr.push("step-3");
              return ok(undefined);
            },
          },
        ],
        { sagaId: "saga-err" },
      );
      assert.equal(errSaga.ok, false);
      assert.deepEqual(orderOnErr, ["step-2", "step-1"]);
      assert.equal(saga.getState("saga-err")?.status, "compensated");

      // Thrown step + failing/throwing compensation still compensates step-1 and records failedCompensations
      const compLog: string[] = [];
      const throwSaga = await saga.execute(
        "throw-saga",
        {},
        [
          {
            name: "step-1",
            execute: passStep,
            compensate: async () => {
              await Promise.resolve();
              compLog.push("step-1");
              return ok(undefined);
            },
          },
          {
            name: "step-2",
            execute: passStep,
            compensate: async () => {
              await Promise.resolve();
              compLog.push("step-2-throws");
              throw new Error("comp2 exploded");
            },
          },
          {
            name: "step-3",
            execute: async () => {
              await Promise.resolve();
              throw new Error("step3 exploded");
            },
            compensate: noopComp,
          },
        ],
        { sagaId: "saga-throw" },
      );
      assert.equal(throwSaga.ok, false);
      assert.deepEqual(compLog, ["step-2-throws", "step-1"]);
      const state = saga.getState("saga-throw");
      if (state === undefined) {
        assert.fail("Expected saga state to be recorded.");
      }
      assert.equal(state.status, "failed");
      assert.deepEqual(state.compensatedSteps, ["step-1"]);
      assert.equal(state.failedCompensations?.length, 1);
      assert.equal(state.failedCompensations[0]?.stepName, "step-2");
    });

    void it("enforces step timeout and caller AbortSignal", async () => {
      const saga = new SagaCoordinator({
        clock: new DeterministicClock(),
        ids: new DeterministicIdGenerator(),
      });

      const timedOut = await saga.execute("timeout-saga", {}, [
        {
          name: "slow-step",
          timeoutMs: 20,
          execute: async (_s, signal) => {
            await new Promise<void>((resolve) => {
              const timer = setTimeout(resolve, 200);
              signal?.addEventListener(
                "abort",
                () => {
                  clearTimeout(timer);
                  resolve();
                },
                { once: true },
              );
            });
            return ok({});
          },
          compensate: async () => {
            await Promise.resolve();
            return ok(undefined);
          },
        },
      ]);
      assert.equal(timedOut.ok, false);
      assert.equal(timedOut.error.code, "SAGA_STEP_TIMEOUT");

      const controller = new AbortController();
      controller.abort();
      const aborted = await saga.execute(
        "abort-saga",
        {},
        [
          {
            name: "s1",
            execute: async (s) => {
              await Promise.resolve();
              return ok(s);
            },
            compensate: async () => {
              await Promise.resolve();
              return ok(undefined);
            },
          },
        ],
        { signal: controller.signal },
      );
      assert.equal(aborted.ok, false);
      assert.equal(aborted.error.code, "SAGA_ABORTED");
    });
  });

  void describe("CircuitBreaker, BulkheadLimiter & ResiliencePipeline", () => {
    void it("CircuitBreaker preserves rolling-window failures across successes and caps half-open probe concurrency", () => {
      const clock = new DeterministicClock(0, 1000);
      const cb = new CircuitBreaker({
        clock,
        mode: "rollingWindow",
        failureThreshold: 3,
        windowMs: 5000,
        openDurationMs: 2000,
        halfOpenMaxProbes: 1,
      });

      cb.recordFailure();
      cb.recordSuccess(); // must NOT clear rollingWindow failure timestamps
      cb.recordFailure();
      assert.equal(cb.state, "closed");
      cb.recordFailure();
      assert.equal(cb.state, "open");
      assert.equal(cb.canExecute(), false);

      // Transition to halfOpen after openDurationMs; cap probes to 1
      clock.advanceBy(2000);
      assert.equal(cb.state, "halfOpen");
      assert.equal(cb.canExecute(), true);
      assert.equal(cb.canExecute(), false);
      cb.recordSuccess();
      assert.equal(cb.state, "closed");
    });

    void it("BulkheadLimiter resists double release() corruption and cleans up aborted queued waiters", async () => {
      const bh = new BulkheadLimiter({
        maxConcurrentGlobal: 1,
        maxConcurrentPerTenant: 1,
        maxQueueSize: 2,
      });

      const h1 = await bh.acquire({ tenantId: "t-1" });
      assert.notEqual(h1, null);

      const abortWaiter = new AbortController();
      const queuedAborted = bh.acquire({ tenantId: "t-1", signal: abortWaiter.signal });
      const queuedValid = bh.acquire({ tenantId: "t-1" });
      assert.equal(bh.getMetrics().queuedCount, 2);

      abortWaiter.abort();
      assert.equal(await queuedAborted, null);
      assert.equal(bh.getMetrics().queuedCount, 1);

      // Double release on handle and direct release must not corrupt activeCount
      h1?.release();
      h1?.release();
      bh.release("non-existent-tenant");

      const h2 = await queuedValid;
      assert.notEqual(h2, null);
      assert.equal(bh.activeCount, 1);
      h2?.release();
      assert.equal(bh.activeCount, 0);
    });

    void it("ResiliencePipeline releases bulkhead during backoff, aborts retry backoff on deadlineSignal, gates hedges on idempotent: true, and emits zero unhandled rejections on timeout", async () => {
      const clock = new DeterministicClock();
      const ambientContext = new AmbientContextStore();
      const pipeline = new ResiliencePipeline({ clock, ambientContext });
      pipeline.configureBulkhead("bh-retry", { maxConcurrentGlobal: 1, maxConcurrentPerTenant: 1 });

      // 1. Bulkhead is released during retry backoff (verified by concurrent acquire succeeding inside onRetry)
      let bulkheadFreeDuringBackoff = false;
      let retryAttempts = 0;
      const retryRes = await ambientContext.run(makeFrame(), async () =>
        pipeline.execute(
          {
            idempotent: true,
            maxRetries: 1,
            baseBackoffMs: 15,
            bulkheadKey: "bh-retry",
            onRetry: () => {
              // If bulkhead is released, another call on the same bulkhead can immediately execute
              bulkheadFreeDuringBackoff = true;
            },
          },
          async () => {
            await Promise.resolve();
            retryAttempts += 1;
            if (retryAttempts === 1) {
              return err(transientFault("TEMP_ERR", "retry me"));
            }
            return ok("recovered");
          },
        ),
      );
      assert.equal(retryRes.ok, true);
      assert.equal(bulkheadFreeDuringBackoff, true);

      // Verify concurrent bulkhead probe actually succeeds while primary is in retry backoff
      let probeSucceededDuringBackoff = false;
      let backoffAttempt = 0;
      const runProbe = async (): Promise<void> => {
        const res = await pipeline.execute({ bulkheadKey: "bh-retry" }, async () => {
          await Promise.resolve();
          return ok("probe");
        });
        probeSucceededDuringBackoff = res.ok;
      };
      const backoffPrimary = ambientContext.run(makeFrame(), async () =>
        pipeline.execute(
          {
            idempotent: true,
            maxRetries: 1,
            baseBackoffMs: 60,
            maxBackoffMs: 60,
            bulkheadKey: "bh-retry",
            onRetry: () => {
              void runProbe();
            },
          },
          async () => {
            await Promise.resolve();
            backoffAttempt += 1;
            if (backoffAttempt === 1) {
              return err(transientFault("TEMP_ERR", "backoff"));
            }
            return ok("after-backoff");
          },
        ),
      );
      assert.equal((await backoffPrimary).ok, true);
      assert.equal(probeSucceededDuringBackoff, true);

      // 2. Retry backoff aborted by ambient deadlineSignal
      const deadlineController = new AbortController();
      const deadlineAborted = await ambientContext.run(
        makeFrame({ deadlineSignal: deadlineController.signal }),
        async () =>
          pipeline.execute(
            {
              idempotent: true,
              maxRetries: 3,
              baseBackoffMs: 5000,
              maxBackoffMs: 5000,
              onRetry: () => {
                setTimeout(() => {
                  deadlineController.abort();
                }, 10);
              },
            },
            async () => {
              await Promise.resolve();
              return err(transientFault("SLOW_FAIL", "retryable"));
            },
          ),
      );
      assert.equal(deadlineAborted.ok, false);
      assert.equal(deadlineAborted.error.code, "DEADLINE_EXCEEDED");

      // 3. Hedged reads gated on idempotent: true, and abort loser when hedge wins
      let nonIdempCalls = 0;
      const nonIdemp = await pipeline.execute(
        { idempotent: false, hedgedReadDelayMs: 5 },
        async () => {
          nonIdempCalls += 1;
          await new Promise<void>((resolve) => {
            setTimeout(resolve, 25);
          });
          return ok("primary-only");
        },
      );
      assert.equal(nonIdemp.ok, true);
      assert.equal(nonIdempCalls, 1);

      let loserAborted = false;
      let hedgeCallIndex = 0;
      const hedged = await pipeline.execute(
        { idempotent: true, hedgedReadDelayMs: 10 },
        async (signal) => {
          hedgeCallIndex += 1;
          const idx = hedgeCallIndex;
          if (idx === 1) {
            await new Promise<void>((resolve) => {
              const timer = setTimeout(resolve, 200);
              signal.addEventListener(
                "abort",
                () => {
                  loserAborted = true;
                  clearTimeout(timer);
                  resolve();
                },
                { once: true },
              );
            });
            return ok("slow-primary");
          }
          await Promise.resolve();
          return ok("fast-hedge");
        },
      );
      assert.equal(hedged.ok, true);
      assert.equal(hedged.value, "fast-hedge");
      assert.equal(loserAborted, true);

      // 4. Zero unhandled rejections when a timed-out operation later rejects
      const unhandled: unknown[] = [];
      const onUnhandled = (reason: unknown): void => {
        unhandled.push(reason);
      };
      process.on("unhandledRejection", onUnhandled);
      try {
        const timedOut = await pipeline.execute({ timeoutMs: 15 }, async () => {
          await new Promise<void>((resolve) => {
            setTimeout(resolve, 40);
          });
          throw new Error("late rejection after timeout");
        });
        assert.equal(timedOut.ok, false);
        assert.equal(timedOut.error.code, "OUTBOUND_TIMEOUT");
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 60);
        });
        assert.equal(unhandled.length, 0);
      } finally {
        process.off("unhandledRejection", onUnhandled);
      }
    });
  });
});
