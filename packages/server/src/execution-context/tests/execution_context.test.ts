import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DeterministicClock } from "../../../dist/domain/index.js";
import {
  AmbientContextStore,
  TraceContextPropagator,
} from "../../../dist/execution-context/index.js";

import type { ExecutionContextFrame } from "../../../dist/execution-context/index.js";
import type { TransactionHandle } from "../../../dist/ports/index.js";

function createFrame(overrides?: Partial<ExecutionContextFrame>): ExecutionContextFrame {
  const controller = new AbortController();
  return {
    correlationId: "corr-default",
    traceId: "4bf92f3577b34da6a3ce929d0e0e4736",
    spanId: "00f067aa0ba902b7",
    tenantId: "tenant-1",
    tenantTier: "pro",
    actor: null,
    deadlineSignal: controller.signal,
    deadlineAtMonotonicMs: 10_000,
    idempotencyKey: null,
    activeTransaction: null,
    isPublicRoute: false,
    recentWrites: new Map(),
    fencingTokens: new Map(),
    ...overrides,
  };
}

function createFakeTransaction(id: string): TransactionHandle {
  return {
    id,
    isolation: "readCommitted",
    depth: 1,
    onCommit: () => undefined,
    onRollback: () => undefined,
    stageOutboxMessage: () => undefined,
    stageAuditRecord: () => undefined,
    getStagedOutboxMessages: () => [],
    getStagedAuditRecords: () => [],
  };
}

void describe("Execution Context", () => {
  void describe("TraceContextPropagator", () => {
    void it("parses valid v00 traceparent and rejects zero IDs, version ff, uppercase hex, and malformed v00 length", () => {
      const valid = TraceContextPropagator.parseInbound({
        traceparent: "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-03",
        tracestate: ["vendor1=a", "vendor2=b"],
      });
      assert.equal(valid.traceId, "4bf92f3577b34da6a3ce929d0e0e4736");
      assert.equal(valid.parentSpanId, "00f067aa0ba902b7");
      assert.equal(valid.traceFlags, "03");
      assert.equal(valid.tracestate, "vendor1=a,vendor2=b");
      assert.match(valid.spanId, /^[0-9a-f]{16}$/);
      assert.notEqual(valid.spanId, valid.parentSpanId);

      // All-zero trace-id, all-zero parent-id, version ff, and v00 with trailing field are rejected
      // and must also discard inbound tracestate.
      const invalidInputs = [
        "00-00000000000000000000000000000000-00f067aa0ba902b7-01",
        "00-4bf92f3577b34da6a3ce929d0e0e4736-0000000000000000-01",
        "ff-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01",
        "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01-extra",
      ];
      for (const traceparent of invalidInputs) {
        const parsed = TraceContextPropagator.parseInbound({ traceparent, tracestate: "vendor=1" });
        assert.equal(parsed.parentSpanId, undefined);
        assert.equal(parsed.tracestate, undefined);
        assert.equal(parsed.traceFlags, "01");
        assert.notEqual(parsed.traceId, "00000000000000000000000000000000");
        assert.notEqual(parsed.traceId, "4bf92f3577b34da6a3ce929d0e0e4736");
      }

      // Uppercase hex rejected by default (strictW3cHex: true), accepted & normalized when false.
      const upper = "00-4BF92F3577B34DA6A3CE929D0E0E4736-00F067AA0BA902B7-0A";
      const strictRejected = TraceContextPropagator.parseInbound({
        traceparent: upper,
        tracestate: "k=v",
      });
      assert.equal(strictRejected.parentSpanId, undefined);
      assert.equal(strictRejected.tracestate, undefined);

      const lenientAccepted = TraceContextPropagator.parseInbound(
        { traceparent: upper, tracestate: "k=v" },
        { strictW3cHex: false },
      );
      assert.equal(lenientAccepted.traceId, "4bf92f3577b34da6a3ce929d0e0e4736");
      assert.equal(lenientAccepted.parentSpanId, "00f067aa0ba902b7");
      assert.equal(lenientAccepted.traceFlags, "0a");
      assert.equal(lenientAccepted.tracestate, "k=v");

      // Future versions 01..fe accept trailing dash-delimited extensions.
      const futureV01 = TraceContextPropagator.parseInbound({
        traceparent: "01-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-00-future-ext",
      });
      assert.equal(futureV01.traceId, "4bf92f3577b34da6a3ce929d0e0e4736");
      assert.equal(futureV01.parentSpanId, "00f067aa0ba902b7");
      assert.equal(futureV01.traceFlags, "00");

      const futureVfe = TraceContextPropagator.parseInbound({
        traceparent: "fe-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01",
      });
      assert.equal(futureVfe.parentSpanId, "00f067aa0ba902b7");
    });

    void it("round-trips baggage and sanitizes x-correlation-id and x-tenant-id", () => {
      const parsed = TraceContextPropagator.parseInbound({
        baggage: "user%20role=admin%2Fops;prop=1,region=us-east-1,bad%0Dkey=val",
        "x-correlation-id": "corr\r\ninjected",
        "x-tenant-id": "   ",
      });
      assert.equal(parsed.baggage?.get("user role"), "admin/ops");
      assert.equal(parsed.baggage.get("region"), "us-east-1");
      assert.equal(parsed.baggage.has("bad\rkey"), false);
      assert.notEqual(parsed.correlationId, "corr\r\ninjected");
      assert.match(parsed.correlationId, /^[0-9a-f]{32}$/);
      assert.equal(parsed.tenantId, null);

      const controlTenant = TraceContextPropagator.parseInbound({
        "x-correlation-id": "  corr-clean  ",
        "x-tenant-id": "tenant\u0000evil",
      });
      assert.equal(controlTenant.correlationId, "corr-clean");
      assert.equal(controlTenant.tenantId, null);

      const untrustedTenant = TraceContextPropagator.parseInbound(
        { "x-tenant-id": "tenant-trusted" },
        { trustTenantHeader: false },
      );
      assert.equal(untrustedTenant.tenantId, null);

      const frame = createFrame({
        baggage: parsed.baggage,
        traceFlags: "0B",
        tracestate: "voloux=1",
      });
      const headers = TraceContextPropagator.serialize(frame, { nowMonotonicMs: 9000 });
      assert.equal(headers.traceparent, "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-0b");
      assert.equal(headers.tracestate, "voloux=1");

      const reparsed = TraceContextPropagator.parseInbound({ ...headers });
      assert.equal(reparsed.baggage?.get("user role"), "admin/ops");
      assert.equal(reparsed.baggage.get("region"), "us-east-1");
    });

    void it("parses all grpc-timeout units, enforces 8-digit cap and strict x-deadline-ms, and serializes with ClockPort", () => {
      const hugeDefault = 10_000_000;
      assert.equal(
        TraceContextPropagator.parseInbound({ "grpc-timeout": "2H" }, hugeDefault).timeoutMs,
        7_200_000,
      );
      assert.equal(
        TraceContextPropagator.parseInbound({ "grpc-timeout": "3M" }, hugeDefault).timeoutMs,
        180_000,
      );
      assert.equal(
        TraceContextPropagator.parseInbound({ "grpc-timeout": "5S" }, hugeDefault).timeoutMs,
        5000,
      );
      assert.equal(
        TraceContextPropagator.parseInbound({ "grpc-timeout": "250m" }, hugeDefault).timeoutMs,
        250,
      );
      assert.equal(
        TraceContextPropagator.parseInbound({ "grpc-timeout": "4500u" }, hugeDefault).timeoutMs,
        4,
      );
      assert.equal(
        TraceContextPropagator.parseInbound({ "grpc-timeout": "500u" }, hugeDefault).timeoutMs,
        1,
      );
      assert.equal(
        TraceContextPropagator.parseInbound({ "grpc-timeout": "3000000n" }, hugeDefault).timeoutMs,
        3,
      );
      assert.equal(
        TraceContextPropagator.parseInbound({ "grpc-timeout": "500n" }, hugeDefault).timeoutMs,
        1,
      );

      // >8 digits in grpc-timeout rejected; falls back to x-deadline-ms or defaultTimeoutMs.
      assert.equal(
        TraceContextPropagator.parseInbound(
          { "grpc-timeout": "123456789m", "x-deadline-ms": "1500" },
          10_000,
        ).timeoutMs,
        1500,
      );
      // Strict x-deadline-ms rejects trailing non-digits ("100abc") and non-positive values.
      assert.equal(
        TraceContextPropagator.parseInbound({ "x-deadline-ms": "100abc" }, 10_000).timeoutMs,
        10_000,
      );
      assert.equal(
        TraceContextPropagator.parseInbound({ "x-deadline-ms": "0" }, 10_000).timeoutMs,
        10_000,
      );
      assert.throws(() => {
        TraceContextPropagator.parseInbound({}, 0);
      }, RangeError);

      // serialize() with custom ClockPort and emitExpiredAsZero toggle.
      const clock = new DeterministicClock(1_700_000_000_000, 10_500);
      const expiredFrame = createFrame({ deadlineAtMonotonicMs: 10_000 });
      const clampedHeaders = TraceContextPropagator.serialize(expiredFrame, { clock });
      assert.equal(clampedHeaders["x-deadline-ms"], "1");
      assert.equal(clampedHeaders["grpc-timeout"], "1m");

      const zeroHeaders = TraceContextPropagator.serialize(expiredFrame, {
        clock,
        emitExpiredAsZero: true,
      });
      assert.equal(zeroHeaders["x-deadline-ms"], "0");
      assert.equal(zeroHeaders["grpc-timeout"], "0m");
    });
  });

  void describe("AmbientContextStore", () => {
    void it("isolates concurrent Promise.all requests and preserves requestScopeKey across nested with* frames without mutating caller frame", async () => {
      const store = new AmbientContextStore();
      const callerFrame = createFrame({ tenantId: "tenant-alpha", spanId: "aaaa1111bbbb2222" });
      const callerFencingBefore = callerFrame.fencingTokens.size;

      const [resA, resB] = await Promise.all([
        store.run(callerFrame, async () => {
          const rootScopeKey = store.getCurrent()?.requestScopeKey;
          assert.ok(rootScopeKey !== undefined);
          await new Promise<void>((resolve) => {
            setTimeout(resolve, 10);
          });
          return store.withSpan("1111222233334444", () =>
            store.withTransaction(createFakeTransaction("tx-1"), () =>
              store.withFencingToken("lock:a", 7, () => {
                const inner = store.getCurrent();
                assert.equal(inner?.requestScopeKey, rootScopeKey);
                assert.equal(inner.parentSpanId, "aaaa1111bbbb2222");
                assert.equal(inner.spanId, "1111222233334444");
                assert.equal(inner.activeTransaction?.id, "tx-1");
                assert.equal(store.getFencingToken("lock:a"), 7);
                return inner.tenantId;
              }),
            ),
          );
        }),
        store.run(
          createFrame({ tenantId: "tenant-beta", spanId: "cccc3333dddd4444" }),
          async () => {
            await new Promise<void>((resolve) => {
              setTimeout(resolve, 5);
            });
            assert.equal(store.getFencingToken("lock:a"), undefined);
            return store.getCurrent()?.tenantId;
          },
        ),
      ]);

      assert.equal(resA, "tenant-alpha");
      assert.equal(resB, "tenant-beta");
      // Caller frame was not mutated in-place.
      assert.equal(callerFrame.activeTransaction, null);
      assert.equal(callerFrame.spanId, "aaaa1111bbbb2222");
      assert.equal(callerFrame.fencingTokens.size, callerFencingBefore);
      assert.equal(callerFrame.requestScopeKey, undefined);
    });

    void it("enforces requireTenantId and maintains bounded monotonic recentWrites", () => {
      const store = new AmbientContextStore({
        maxRecentWritesEntries: 2,
        strictContextRequiredOnWith: true,
      });

      assert.equal(store.requireTenantId().ok, false);
      assert.throws(() => {
        store.withSpan("1111222233334444", () => undefined);
      }, /No active Ambient Execution Context/);

      for (const badTenant of [null, "", "   "]) {
        const res = store.run(createFrame({ tenantId: badTenant }), () => store.requireTenantId());
        assert.equal(res.ok, false);
        assert.equal(res.error.code, "MISSING_TENANT_CONTEXT");
      }

      store.run(createFrame({ tenantId: "tenant-ok" }), () => {
        const okTenant = store.requireTenantId();
        assert.equal(okTenant.ok, true);
        assert.equal(okTenant.value, "tenant-ok");

        // Monotonicity: lower timestamp must not regress recorded write.
        store.recordWrite("k1", 500);
        store.recordWrite("k1", 200);
        assert.equal(store.getLastWriteMs("k1"), 500);
        store.recordWrite("k1", Number.NaN);
        assert.equal(store.getLastWriteMs("k1"), 500);

        // Bounded LRU eviction at maxRecentWritesEntries: 2.
        store.recordWrite("k2", 600);
        store.recordWrite("k1", 700); // refreshes k1 so k2 becomes oldest
        store.recordWrite("k3", 800); // evicts k2
        assert.equal(store.getLastWriteMs("k2"), undefined);
        assert.equal(store.getLastWriteMs("k1"), 700);
        assert.equal(store.getLastWriteMs("k3"), 800);
      });
    });

    void it("manages child AbortSignal, deadline clamping, parent abort propagation, and timer cleanup in withDeadline", async () => {
      const clock = new DeterministicClock(1_700_000_000_000, 1000);
      const store = new AmbientContextStore({ clock });
      const parentController = new AbortController();
      const frame = createFrame({
        deadlineSignal: parentController.signal,
        deadlineAtMonotonicMs: 6000, // 5000ms remaining
      });

      // 1. Child timeout aborts child signal without aborting parent signal.
      await store.run(frame, async () => {
        let childSignal: AbortSignal | undefined;
        await store.withDeadline(25, async () => {
          childSignal = store.getCurrent()?.deadlineSignal;
          assert.equal(store.getCurrent()?.deadlineAtMonotonicMs, 1025);
          assert.equal(childSignal?.aborted, false);
          await new Promise<void>((resolve) => {
            setTimeout(resolve, 45);
          });
          assert.equal(childSignal.aborted, true);
          assert.equal(store.isAborted(), true);
        });
        assert.equal(parentController.signal.aborted, false);
      });

      // 2. Early sync/async return cleans up timer so child signal does not fire later.
      await store.run(frame, async () => {
        let capturedSyncSignal: AbortSignal | undefined;
        store.withDeadline(25, () => {
          capturedSyncSignal = store.getCurrent()?.deadlineSignal;
        });
        let capturedAsyncSignal: AbortSignal | undefined;
        await store.withDeadline(25, async () => {
          capturedAsyncSignal = store.getCurrent()?.deadlineSignal;
          await Promise.resolve();
        });
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 45);
        });
        assert.equal(capturedSyncSignal?.aborted, false);
        assert.equal(capturedAsyncSignal?.aborted, false);
      });

      // 3. Clamps child deadline to parent's deadline and propagates parent abort.
      await store.run(frame, async () => {
        await store.withDeadline(99_999, async () => {
          assert.equal(store.getCurrent()?.deadlineAtMonotonicMs, 6000);
          parentController.abort("parent-cancelled");
          await Promise.resolve();
          assert.equal(store.isAborted(), true);
          assert.equal(store.getCurrent()?.deadlineSignal.reason, "parent-cancelled");
        });
      });
    });
  });
});
