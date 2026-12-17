import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createToken, DiContainer } from "../../../dist/di/index.js";
import { AmbientContextStore } from "../../../dist/execution-context/index.js";

import type { ExecutionContextFrame } from "../../../dist/execution-context/index.js";
import type { TransactionHandle } from "../../../dist/ports/index.js";

function createFrame(tenantId: string): ExecutionContextFrame {
  return {
    correlationId: `corr-${tenantId}`,
    traceId: "4bf92f3577b34da6a3ce929d0e0e4736",
    spanId: "00f067aa0ba902b7",
    tenantId,
    tenantTier: "pro",
    actor: null,
    deadlineSignal: new AbortController().signal,
    deadlineAtMonotonicMs: 10_000,
    idempotencyKey: null,
    activeTransaction: null,
    isPublicRoute: false,
    recentWrites: new Map(),
    fencingTokens: new Map(),
  };
}

function createFakeTx(id: string): TransactionHandle {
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

void describe("DI Container", () => {
  void describe("validateGraph", () => {
    void it("detects missing dependencies, direct and multi-hop cycles, direct and transitive captive deps, and optional transient capture", () => {
      // Missing dependency
      const missingDep = createToken<string>("MissingDep");
      const consumer = createToken<string>("Consumer");
      const missingContainer = new DiContainer();
      missingContainer.register({
        token: consumer,
        lifecycle: "singleton",
        dependencies: [missingDep],
        factory: (resolve) => resolve(missingDep),
      });
      const missingRes = missingContainer.validateGraph();
      assert.equal(missingRes.valid, false);
      assert.ok(missingRes.errors.some((e) => e.includes('Missing dependency "MissingDep"')));

      // Direct cycle (A -> B -> A) and multi-hop cycle (X -> Y -> Z -> X)
      const a = createToken<string>("A");
      const b = createToken<string>("B");
      const x = createToken<string>("X");
      const y = createToken<string>("Y");
      const z = createToken<string>("Z");
      const cycleContainer = new DiContainer();
      cycleContainer.register({
        token: a,
        lifecycle: "singleton",
        dependencies: [b],
        factory: () => "a",
      });
      cycleContainer.register({
        token: b,
        lifecycle: "singleton",
        dependencies: [a],
        factory: () => "b",
      });
      cycleContainer.register({
        token: x,
        lifecycle: "singleton",
        dependencies: [y],
        factory: () => "x",
      });
      cycleContainer.register({
        token: y,
        lifecycle: "singleton",
        dependencies: [z],
        factory: () => "y",
      });
      cycleContainer.register({
        token: z,
        lifecycle: "singleton",
        dependencies: [x],
        factory: () => "z",
      });
      const cycleRes = cycleContainer.validateGraph();
      assert.equal(cycleRes.valid, false);
      assert.ok(cycleRes.errors.some((e) => e.includes("A -> B -> A")));
      assert.ok(cycleRes.errors.some((e) => e.includes("X -> Y -> Z -> X")));

      // Direct captive (singleton -> requestScoped) & transitive captive (singleton -> transient -> requestScoped)
      const reqTok = createToken<string>("Req");
      const transTok = createToken<string>("Trans");
      const directSing = createToken<string>("DirectSing");
      const transSing = createToken<string>("TransSing");
      const captiveContainer = new DiContainer();
      captiveContainer.register({ token: reqTok, lifecycle: "requestScoped", factory: () => "r" });
      captiveContainer.register({
        token: transTok,
        lifecycle: "transient",
        dependencies: [reqTok],
        factory: (resolve) => resolve(reqTok),
      });
      captiveContainer.register({
        token: directSing,
        lifecycle: "singleton",
        dependencies: [reqTok],
        factory: (resolve) => resolve(reqTok),
      });
      captiveContainer.register({
        token: transSing,
        lifecycle: "singleton",
        dependencies: [transTok],
        factory: (resolve) => resolve(transTok),
      });
      const captiveRes = captiveContainer.validateGraph();
      assert.equal(captiveRes.valid, false);
      assert.ok(
        captiveRes.errors.some(
          (e) => e.includes('singleton "DirectSing"') && e.includes('requestScoped "Req"'),
        ),
      );
      assert.ok(
        captiveRes.errors.some(
          (e) =>
            e.includes('singleton "TransSing"') &&
            e.includes("transitively depends on requestScoped") &&
            e.includes("TransSing -> Trans -> Req"),
        ),
      );

      // Optional disallowSingletonTransientCapture
      const transientLeaf = createToken<string>("TransientLeaf");
      const singOwner = createToken<string>("SingOwner");
      const defaultAllowed = new DiContainer();
      defaultAllowed.register({ token: transientLeaf, lifecycle: "transient", factory: () => "t" });
      defaultAllowed.register({
        token: singOwner,
        lifecycle: "singleton",
        dependencies: [transientLeaf],
        factory: (resolve) => resolve(transientLeaf),
      });
      assert.equal(defaultAllowed.validateGraph().valid, true);

      const strictTransient = new DiContainer(undefined, {
        disallowSingletonTransientCapture: true,
      });
      strictTransient.register({
        token: transientLeaf,
        lifecycle: "transient",
        factory: () => "t",
      });
      strictTransient.register({
        token: singOwner,
        lifecycle: "singleton",
        dependencies: [transientLeaf],
        factory: (resolve) => resolve(transientLeaf),
      });
      const strictRes = strictTransient.validateGraph();
      assert.equal(strictRes.valid, false);
      assert.ok(
        strictRes.errors.some(
          (e) => e.includes('singleton "SingOwner"') && e.includes('transient "TransientLeaf"'),
        ),
      );
    });
  });

  void describe("runtime resolution & request scopes", () => {
    void it("rejects blank token names, undeclared runtime cycles, and scopes requestScoped instances across nested spans vs concurrent requests", async () => {
      assert.throws(() => createToken(""), TypeError);
      assert.throws(() => createToken("   "), TypeError);

      // Undeclared runtime cycle throws cleanly rather than overflowing the stack.
      const cycA = createToken<string>("CycA");
      const cycB = createToken<string>("CycB");
      const cycleDi = new DiContainer();
      cycleDi.register({ token: cycA, lifecycle: "singleton", factory: (r) => r(cycB) });
      cycleDi.register({ token: cycB, lifecycle: "singleton", factory: (r) => r(cycA) });
      assert.throws(
        () => cycleDi.resolve(cycA),
        /Circular dependency detected at runtime: CycA -> CycB -> CycA/,
      );

      // requestScoped behavior across nested withSpan/withTransaction and concurrent requests.
      const ambient = new AmbientContextStore();
      const di = new DiContainer(ambient);
      const reqService = createToken<{ readonly id: number }>("ReqService");
      let seq = 0;
      const disposedIds: number[] = [];

      di.register({
        token: reqService,
        lifecycle: "requestScoped",
        factory: () => {
          seq += 1;
          return { id: seq };
        },
        dispose: (inst) => {
          disposedIds.push(inst.id);
        },
      });

      assert.throws(
        () => di.resolve(reqService),
        /Cannot resolve requestScoped token "ReqService" outside an active Ambient Execution Context/,
      );

      const [req1, req2] = await Promise.all([
        ambient.run(createFrame("t1"), async () => {
          const root = di.resolve(reqService);
          await new Promise<void>((resolve) => {
            setTimeout(resolve, 10);
          });
          const inNested = ambient.withSpan("1111222233334444", () =>
            ambient.withTransaction(createFakeTx("tx-1"), () => di.resolve(reqService)),
          );
          assert.equal(root, inNested);
          await di.disposeRequestScope();
          return root;
        }),
        ambient.run(createFrame("t2"), async () => {
          const root = di.resolve(reqService);
          await new Promise<void>((resolve) => {
            setTimeout(resolve, 5);
          });
          const same = di.resolve(reqService);
          assert.equal(root, same);
          await di.disposeRequestScope();
          return root;
        }),
      ]);

      assert.notEqual(req1, req2);
      assert.deepEqual(
        disposedIds.toSorted((l, r) => l - r),
        [1, 2],
      );
    });
  });

  void describe("override, freeze, child containers, and resolveAsync eviction", () => {
    void it("invalidates caches pre-freeze, blocks post-freeze mutation, isolates children, and evicts rejected async promises", async () => {
      const baseTok = createToken<string>("Base");
      const depTok = createToken<string>("Dep");
      const asyncTok = createToken<Promise<string>>("AsyncTok");

      const parent = new DiContainer();
      parent.register({ token: baseTok, lifecycle: "singleton", factory: () => "v1" });
      assert.equal(parent.resolve(baseTok), "v1");

      // override() and register() pre-freeze invalidate cached singleton and topological cache.
      parent.override(baseTok, "v2");
      assert.equal(parent.resolve(baseTok), "v2");

      parent.register({ token: baseTok, lifecycle: "singleton", factory: () => "v3" });
      assert.equal(parent.resolve(baseTok), "v3");

      // resolveAsync evicts rejected promises so subsequent resolution retries.
      let attempts = 0;
      parent.register({
        token: asyncTok,
        lifecycle: "singleton",
        factory: async () => {
          attempts += 1;
          await Promise.resolve();
          if (attempts === 1) {
            throw new Error("transient boot failure");
          }
          return "ready";
        },
      });
      await assert.rejects(async () => parent.resolveAsync(asyncTok), /transient boot failure/);
      // Flush microtask queue for rejection eviction handler.
      await Promise.resolve();
      const recovered = await parent.resolveAsync(asyncTok);
      assert.equal(recovered, "ready");
      assert.equal(attempts, 2);

      // Post-freeze mutation rejected.
      parent.freeze();
      assert.equal(parent.isFrozen, true);
      assert.throws(() => {
        parent.override(baseTok, "v4");
      }, /after DI container is frozen/);
      assert.throws(() => {
        parent.register({ token: depTok, lifecycle: "singleton", factory: () => "d" });
      }, /after DI container is frozen/);

      // createChild inherits parent singletons and disposes independently.
      const childDisposed: string[] = [];
      const child = parent.createChild();
      child.register({
        token: depTok,
        lifecycle: "singleton",
        dependencies: [baseTok],
        factory: (r) => `child:${r(baseTok)}`,
        dispose: (v) => {
          childDisposed.push(v);
        },
      });
      assert.equal(child.resolve(baseTok), "v3");
      assert.equal(child.resolve(depTok), "child:v3");

      await child.dispose();
      assert.deepEqual(childDisposed, ["child:v3"]);
      assert.equal(parent.isDisposed, false);
      assert.equal(parent.resolve(baseTok), "v3");
    });
  });

  void describe("dispose semantics", () => {
    void it("disposes in reverse topological order, runs remaining disposers on failure, is idempotent, and rejects post-dispose resolve", async () => {
      const dbTok = createToken<string>("Db");
      const repoTok = createToken<string>("Repo");
      const svcTok = createToken<string>("Svc");

      const order: string[] = [];
      const di = new DiContainer();
      di.register({
        token: dbTok,
        lifecycle: "singleton",
        factory: () => "db",
        dispose: () => {
          order.push("db");
        },
      });
      di.register({
        token: repoTok,
        lifecycle: "singleton",
        dependencies: [dbTok],
        factory: (r) => `${r(dbTok)}:repo`,
        dispose: () => {
          order.push("repo-fail");
          throw new Error("repo close error");
        },
      });
      di.register({
        token: svcTok,
        lifecycle: "singleton",
        dependencies: [repoTok],
        factory: (r) => `${r(repoTok)}:svc`,
        dispose: () => {
          order.push("svc");
        },
      });

      assert.equal(di.resolve(svcTok), "db:repo:svc");

      // Failing disposer in the middle must still execute remaining disposers and surface AggregateError.
      await assert.rejects(
        async () => di.dispose(),
        (error: unknown) =>
          error instanceof AggregateError &&
          error.errors.length === 1 &&
          error.message.includes("Repo"),
      );
      assert.deepEqual(order, ["svc", "repo-fail", "db"]);

      // Post-dispose resolve rejected.
      assert.throws(() => di.resolve(dbTok), /after DI container has been disposed/);

      // Concurrent double dispose is idempotent and onDisposeError suppresses throw.
      const callbackErrors: string[] = [];
      let disposeCount = 0;
      const di2 = new DiContainer(undefined, {
        onDisposeError: (tokenName) => {
          callbackErrors.push(tokenName);
        },
      });
      di2.register({
        token: dbTok,
        lifecycle: "singleton",
        factory: () => "db2",
        dispose: async () => {
          disposeCount += 1;
          await new Promise<void>((resolve) => {
            setTimeout(resolve, 10);
          });
          throw new Error("boom");
        },
      });
      di2.resolve(dbTok);
      await Promise.all([di2.dispose(), di2.dispose()]);
      assert.equal(disposeCount, 1);
      assert.deepEqual(callbackErrors, ["Db"]);
    });
  });
});
