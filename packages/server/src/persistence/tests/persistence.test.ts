import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { InMemoryPqcCryptoAdapter } from "../../../dist/crypto/index.js";
import {
  InMemoryCacheAdapter,
  InMemoryDatabaseAdapter,
} from "../../../dist/database-cache/index.js";
import { DeterministicClock, DeterministicIdGenerator } from "../../../dist/domain/index.js";
import { AmbientContextStore } from "../../../dist/execution-context/index.js";
import {
  BoundedLruCache,
  ConsistencyRouter,
  FieldEncryptionTransform,
  MultiTierCacheCoordinator,
  QueryGuardrails,
  RepositoryTypedStore,
  SingleflightGroup,
} from "../../../dist/persistence/index.js";
import { err, ok, transientFault } from "../../../dist/result-pipeline/index.js";

import type { ExecutionContextFrame } from "../../../dist/execution-context/index.js";
import type {
  KeyValueCachePort,
  NativeEscapeHatchOptions,
  RelationalStorePort,
} from "../../../dist/ports/index.js";
import type { PlatformFault, Result } from "../../../dist/result-pipeline/index.js";

function createFrame(overrides: Partial<ExecutionContextFrame> = {}): ExecutionContextFrame {
  const controller = new AbortController();
  return {
    correlationId: "corr-1",
    traceId: "0123456789abcdef0123456789abcdef",
    spanId: "0123456789abcdef",
    tenantId: "tenant-a",
    tenantTier: "pro",
    actor: {
      subjectId: "user-1",
      roles: ["member"],
      scopes: ["read", "write"],
      authMethod: "ml-dsa-jwt",
      attributes: {},
    },
    deadlineSignal: controller.signal,
    deadlineAtMonotonicMs: Number.POSITIVE_INFINITY,
    idempotencyKey: null,
    activeTransaction: null,
    isPublicRoute: false,
    recentWrites: new Map(),
    fencingTokens: new Map(),
    ...overrides,
  };
}

interface OrderRecord {
  readonly id: string;
  readonly tenantId?: string;
  readonly email?: string | null;
  readonly status: string;
  readonly amount: number;
  readonly version?: number;
  readonly deletedAt?: string | null;
}

void describe("Layer 5 Persistence", () => {
  void describe("BoundedLruCache", () => {
    void it("enforces O(1) LRU eviction, byte-cap, and skips oversized single entries", () => {
      const clock = new DeterministicClock(1_700_000_000_000, 1000);
      const cache = new BoundedLruCache({ maxItems: 2, maxBytes: 120, clock });

      cache.set("k1", "aaaa", { ttlMs: 1000 });
      cache.set("k2", "bbbb", { ttlMs: 1000 });
      // Promote k1 to MRU; k2 becomes LRU.
      assert.equal(cache.get("k1")?.value, "aaaa");
      cache.set("k3", "cccc", { ttlMs: 1000 });

      assert.equal(cache.get("k2"), null);
      assert.equal(cache.get("k1")?.value, "aaaa");
      assert.equal(cache.get("k3")?.value, "cccc");

      // Byte cap evicts older entries to make room.
      cache.set("k4", "x".repeat(115), { ttlMs: 1000 });
      assert.equal(cache.size, 1);
      assert.equal(cache.get("k4")?.value, "x".repeat(115));
      assert.ok(cache.currentBytes <= 120);

      // Oversized entry (> maxBytes) is rejected without corrupting size/bytes.
      cache.set("k4", "x".repeat(200), { ttlMs: 1000 });
      assert.equal(cache.get("k4"), null);
      assert.equal(cache.size, 0);
      assert.equal(cache.currentBytes, 0);
    });

    void it("handles maxItems: 0, NaN caps/TTLs, and ttlMs: 0 immediate expiry", () => {
      const clock = new DeterministicClock(1_700_000_000_000, 1000);

      const zeroCap = new BoundedLruCache({ maxItems: 0, clock });
      zeroCap.set("k1", "v1", { ttlMs: 1000 });
      assert.equal(zeroCap.size, 0);
      assert.equal(zeroCap.get("k1"), null);

      const nanCap = new BoundedLruCache({ maxItems: Number.NaN, maxBytes: Number.NaN, clock });
      nanCap.set("valid", "ok", { ttlMs: 1000 });
      assert.equal(nanCap.get("valid")?.value, "ok");

      // NaN TTL deletes any existing entry and refuses to store.
      nanCap.set("valid", "bad", { ttlMs: Number.NaN });
      assert.equal(nanCap.get("valid"), null);

      // ttlMs: 0 without SWR expires immediately and deletes existing entry.
      nanCap.set("ephemeral", "v1", { ttlMs: 500 });
      nanCap.set("ephemeral", "v2", { ttlMs: 0 });
      assert.equal(nanCap.get("ephemeral"), null);
    });

    void it("transitions through fresh, stale, and expired SWR states", () => {
      const clock = new DeterministicClock(1_700_000_000_000, 1000);
      const cache = new BoundedLruCache({ clock });

      cache.set("item", { n: 1 }, { ttlMs: 100, staleWhileRevalidateMs: 50 });

      const fresh = cache.get("item");
      assert.deepEqual(fresh, { value: { n: 1 }, stale: false });

      clock.advanceBy(100);
      const stale = cache.get("item");
      assert.deepEqual(stale, { value: { n: 1 }, stale: true });

      clock.advanceBy(50);
      assert.equal(cache.get("item"), null);
      assert.equal(cache.size, 0);
    });

    void it("supports trailing-* deleteByPattern, deleteByTag, and cloneOnRead isolation", () => {
      const clock = new DeterministicClock(1_700_000_000_000, 1000);
      const cache = new BoundedLruCache({ clock, cloneOnRead: true });

      const source = { nested: { count: 1 } };
      cache.set("scope:a:1", source, { ttlMs: 1000, tags: ["t1", "shared"] });
      cache.set("scope:a:2", { nested: { count: 2 } }, { ttlMs: 1000, tags: ["shared"] });
      cache.set("other:1", { nested: { count: 3 } }, { ttlMs: 1000, tags: ["t2"] });

      // Mutating caller input or returned clone must not mutate stored entry.
      source.nested.count = 999;
      const firstRead = cache.get("scope:a:1");
      assert.deepEqual(firstRead?.value, { nested: { count: 1 } });
      if (typeof firstRead.value === "object") {
        const nestedObj: unknown = Reflect.get(firstRead.value, "nested");
        if (typeof nestedObj === "object" && nestedObj !== null) {
          Reflect.set(nestedObj, "count", 777);
        }
      }
      assert.deepEqual(cache.get("scope:a:1")?.value, { nested: { count: 1 } });

      // Trailing wildcard pattern parity.
      assert.equal(cache.deleteByPattern("scope:a:*"), 2);
      assert.equal(cache.get("scope:a:1"), null);
      assert.equal(cache.get("scope:a:2"), null);
      assert.notEqual(cache.get("other:1"), null);

      // deleteByTag removes tagged entries only.
      assert.equal(cache.deleteByTag("t2"), 1);
      assert.equal(cache.size, 0);

      // cloneOnRead: false returns the same object reference.
      const uncloned = new BoundedLruCache({ clock, cloneOnRead: false });
      const ref = { count: 1 };
      uncloned.set("ref", ref, { ttlMs: 1000 });
      assert.equal(uncloned.get("ref")?.value, ref);
    });
  });

  void describe("SingleflightGroup", () => {
    void it("coalesces concurrent loads, propagates sync/async throws, and cleans up", async () => {
      const group = new SingleflightGroup();
      let calls = 0;
      let release: (() => void) | undefined;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });

      const p1 = group.execute("k1", async () => {
        calls += 1;
        await gate;
        return "value-1";
      });
      const p2 = group.execute("k1", async () => {
        calls += 1;
        await Promise.resolve();
        return "should-not-run";
      });

      assert.equal(group.inFlightCount, 1);
      release?.();
      const [r1, r2] = await Promise.all([p1, p2]);
      assert.equal(r1, "value-1");
      assert.equal(r2, "value-1");
      assert.equal(calls, 1);
      assert.equal(group.inFlightCount, 0);

      // Async throw propagates to all coalesced callers and cleans up.
      const asyncErr1 = group.execute("fail-async", async () => {
        await Promise.resolve();
        throw new Error("boom-async");
      });
      const asyncErr2 = group.execute("fail-async", async () => {
        await Promise.resolve();
        return "unused";
      });
      await assert.rejects(asyncErr1, /boom-async/);
      await assert.rejects(asyncErr2, /boom-async/);
      assert.equal(group.inFlightCount, 0);

      // Sync throw inside loader cleans up and allows recovery on next execute.
      const syncErr = group.execute("fail-sync", () => {
        throw new Error("boom-sync");
      });
      await assert.rejects(syncErr, /boom-sync/);
      assert.equal(group.inFlightCount, 0);

      const recovered = await group.execute("fail-sync", async () => {
        await Promise.resolve();
        return "recovered";
      });
      assert.equal(recovered, "recovered");
    });

    void it("isolates per-caller AbortSignal and detaches stale loads with forget()", async () => {
      const group = new SingleflightGroup();
      let releaseFirst: (() => void) | undefined;
      const gateFirst = new Promise<void>((resolve) => {
        releaseFirst = resolve;
      });

      // Pre-aborted signal rejects without invoking loader.
      const preAborted = new AbortController();
      preAborted.abort(new Error("pre-aborted"));
      let preCalled = false;
      await assert.rejects(
        group.execute(
          "pre",
          async () => {
            preCalled = true;
            await Promise.resolve();
            return 1;
          },
          { signal: preAborted.signal },
        ),
        /pre-aborted/,
      );
      assert.equal(preCalled, false);

      // Aborting caller A does not abort coalesced caller B.
      const abortA = new AbortController();
      const callerA = group.execute(
        "shared",
        async () => {
          await gateFirst;
          return "shared-ok";
        },
        { signal: abortA.signal },
      );
      const callerB = group.execute("shared", async () => {
        await Promise.resolve();
        return "unused";
      });
      abortA.abort(new Error("caller-a-cancelled"));
      await assert.rejects(callerA, /caller-a-cancelled/);
      releaseFirst?.();
      assert.equal(await callerB, "shared-ok");

      // forget() detaches an in-flight load so a subsequent caller starts a fresh load.
      let releaseStale: (() => void) | undefined;
      const staleGate = new Promise<void>((resolve) => {
        releaseStale = resolve;
      });
      const stalePromise = group.execute("detach", async () => {
        await staleGate;
        return "stale";
      });
      group.forget("detach");
      assert.equal(group.inFlightCount, 0);

      const freshValue = await group.execute("detach", async () => {
        await Promise.resolve();
        return "fresh";
      });
      assert.equal(freshValue, "fresh");
      releaseStale?.();
      assert.equal(await stalePromise, "stale");
      assert.equal(group.inFlightCount, 0);
    });
  });

  void describe("MultiTierCacheCoordinator", () => {
    void it("coalesces L2 GET under burst, never caches Err results, and enforces negativeCacheTtlMs", async () => {
      const clock = new DeterministicClock(1_700_000_000_000, 1000);
      const ambientContext = new AmbientContextStore();
      const backingL2 = new InMemoryCacheAdapter(clock);
      await backingL2.set("k:hit", { ok: true, value: "from-l2" }, { ttlMs: 5000 });

      let l2GetCalls = 0;
      const countingL2: KeyValueCachePort = {
        name: "counting-l2",
        capabilities: backingL2.capabilities,
        ping: async (signal) => backingL2.ping(signal),
        get: async <TValue = unknown>(key: string) => {
          l2GetCalls += 1;
          await new Promise<void>((resolve) => {
            setTimeout(resolve, 10);
          });
          return backingL2.get<TValue>(key);
        },
        set: async (key, value, options) => backingL2.set(key, value, options),
        delete: async (key) => backingL2.delete(key),
        deleteByTag: async (tag) => backingL2.deleteByTag(tag),
        deleteByPattern: async (pattern) => backingL2.deleteByPattern(pattern),
        increment: async (key, options) => backingL2.increment(key, options),
        dispose: async () => backingL2.dispose(),
      };

      const coordinator = new MultiTierCacheCoordinator({
        policy: { mode: "read-through", ttlMs: 1000, ttlJitterPercent: 0 },
        clock,
        ambientContext,
        l2: countingL2,
        negativeCacheTtlMs: 50,
      });

      // Burst of 5 concurrent readers triggers exactly 1 L2 GET and 0 loader calls.
      let loaderCalls = 0;
      const burst = await Promise.all(
        Array.from({ length: 5 }, async () =>
          coordinator.getOrLoad("k:hit", async () => {
            loaderCalls += 1;
            await Promise.resolve();
            return ok("from-loader");
          }),
        ),
      );
      assert.equal(l2GetCalls, 1);
      assert.equal(loaderCalls, 0);
      for (const item of burst) {
        assert.deepEqual(item, ok("from-l2"));
      }

      // Err results ({ ok: false }) are never cached.
      let errLoads = 0;
      const errLoader = async (): Promise<Result<string, PlatformFault>> => {
        errLoads += 1;
        await Promise.resolve();
        return err(transientFault("DB_DOWN", "temporary failure"));
      };
      const firstErr = await coordinator.getOrLoad("k:err", errLoader);
      const secondErr = await coordinator.getOrLoad("k:err", errLoader);
      assert.equal(firstErr.ok, false);
      assert.equal(secondErr.ok, false);
      assert.equal(errLoads, 2);

      // Negative values (ok(null)) use shorter negativeCacheTtlMs without SWR.
      let negLoads = 0;
      const negLoader = async (): Promise<Result<string | null, PlatformFault>> => {
        negLoads += 1;
        await Promise.resolve();
        return ok(null);
      };
      assert.deepEqual(await coordinator.getOrLoad("k:missing", negLoader), ok(null));
      assert.deepEqual(await coordinator.getOrLoad("k:missing", negLoader), ok(null));
      assert.equal(negLoads, 1);

      clock.advanceBy(50);
      assert.deepEqual(await coordinator.getOrLoad("k:missing", negLoader), ok(null));
      assert.equal(negLoads, 2);

      await backingL2.dispose();
    });

    void it("invalidates L1+L2 by pattern, degrades gracefully on L2 throws, and drains SWR refreshes", async () => {
      const clock = new DeterministicClock(1_700_000_000_000, 1000);
      const ambientContext = new AmbientContextStore();
      const l2 = new InMemoryCacheAdapter(clock);

      const coord = new MultiTierCacheCoordinator({
        policy: {
          mode: "read-through",
          ttlMs: 100,
          staleWhileRevalidateMs: 100,
          ttlJitterPercent: 0,
        },
        clock,
        ambientContext,
        l2,
      });

      await coord.getOrLoad("scope:1", async () => {
        await Promise.resolve();
        return "v1";
      });
      await coord.getOrLoad("other:1", async () => {
        await Promise.resolve();
        return "keep";
      });

      // invalidatePattern clears both L1 and L2 for matching keys only.
      await coord.invalidatePattern("scope:*");
      const scopeL2 = await l2.get("scope:1");
      assert.equal(scopeL2.ok, true);
      assert.equal(scopeL2.value, null);
      const otherL2 = await l2.get<string>("other:1");
      assert.equal(otherL2.ok, true);
      assert.equal(otherL2.value, "keep");

      let reloaded = false;
      const freshVal = await coord.getOrLoad("scope:1", async () => {
        reloaded = true;
        await Promise.resolve();
        return "v2";
      });
      assert.equal(reloaded, true);
      assert.equal(freshVal, "v2");

      // SWR stale hit returns stale immediately and drain() finishes background refresh.
      clock.advanceBy(100);
      let swrCalls = 0;
      const staleVal = await coord.getOrLoad("scope:1", async () => {
        swrCalls += 1;
        await Promise.resolve();
        return "v3-refreshed";
      });
      assert.equal(staleVal, "v2");
      await coord.drain();
      assert.equal(swrCalls, 1);

      const postRefresh = await coord.getOrLoad("scope:1", async () => {
        swrCalls += 1;
        await Promise.resolve();
        return "unused";
      });
      assert.equal(postRefresh, "v3-refreshed");
      assert.equal(swrCalls, 1);

      // L2 throw degrades gracefully and invokes onL2Error.
      const errors: string[] = [];
      const brokenL2: KeyValueCachePort = {
        name: "broken-l2",
        capabilities: {},
        ping: async () => {
          await Promise.resolve();
          return ok(undefined);
        },
        get: async () => {
          await Promise.resolve();
          throw new Error("l2-get-boom");
        },
        set: async () => {
          await Promise.resolve();
          throw new Error("l2-set-boom");
        },
        delete: async () => {
          await Promise.resolve();
          throw new Error("l2-del-boom");
        },
        deleteByTag: async () => {
          await Promise.resolve();
          throw new Error("l2-tag-boom");
        },
        deleteByPattern: async () => {
          await Promise.resolve();
          throw new Error("l2-pat-boom");
        },
        increment: async () => {
          await Promise.resolve();
          throw new Error("l2-inc-boom");
        },
        dispose: async () => {
          await Promise.resolve();
        },
      };
      const degrading = new MultiTierCacheCoordinator({
        policy: { mode: "read-through", ttlMs: 500, ttlJitterPercent: 0 },
        clock,
        ambientContext,
        l2: brokenL2,
        onL2Error: (op) => {
          errors.push(op);
        },
      });
      const fallback = await degrading.getOrLoad("degrade:1", async () => {
        await Promise.resolve();
        return "from-db";
      });
      assert.equal(fallback, "from-db");
      assert.deepEqual(errors, ["get", "set"]);

      await l2.dispose();
    });
  });

  void describe("FieldEncryptionTransform", () => {
    void it("fails closed without crypto and stops cross-row & cross-field AAD swap attacks", async () => {
      const noCrypto = new FieldEncryptionTransform({
        encryptedFields: ["ssn"],
        blindIndexedFields: ["email"],
      });
      assert.equal((await noCrypto.encryptRecord({ id: "r1", ssn: "123" })).ok, false);
      assert.equal((await noCrypto.decryptRecord({ id: "r1", ssn: "vqenc:v1:abc" })).ok, false);
      assert.equal(
        (await noCrypto.reEncryptStaleFields({ id: "r1", ssn: "vqenc:v1:abc" })).ok,
        false,
      );
      assert.equal((await noCrypto.rewriteWhereForBlindIndex({ email: "a@b.com" })).ok, false);

      const crypto = new InMemoryPqcCryptoAdapter();
      const transform = new FieldEncryptionTransform({
        encryptedFields: ["ssn", "secretNote"],
        blindIndexedFields: ["email"],
        crypto,
      });

      const encRow1 = await transform.encryptRecord(
        { id: "row-1", ssn: "111-11-1111", secretNote: "alpha", email: "a@test.dev" },
        "users:tenant-a",
      );
      assert.equal(encRow1.ok, true);

      // Valid decryption succeeds and strips __bidx columns.
      const decRow1 = await transform.decryptRecord(encRow1.value, "users:tenant-a");
      assert.equal(decRow1.ok, true);
      assert.equal(decRow1.value["ssn"], "111-11-1111");
      assert.equal(decRow1.value["secretNote"], "alpha");
      assert.equal("email__bidx" in decRow1.value, false);

      // Cross-row swap attack fails AAD verification.
      const crossRowSwap = await transform.decryptRecord(
        { ...encRow1.value, id: "row-2" },
        "users:tenant-a",
      );
      assert.equal(crossRowSwap.ok, false);

      // Cross-field swap attack fails AAD verification.
      const crossFieldSwap = await transform.decryptRecord(
        { ...encRow1.value, secretNote: encRow1.value["ssn"] },
        "users:tenant-a",
      );
      assert.equal(crossFieldSwap.ok, false);
    });

    void it("separates blind indices by tenant/field, clears __bidx on null, rewrites where, and re-encrypts stale fields", async () => {
      const crypto = new InMemoryPqcCryptoAdapter();
      const transform = new FieldEncryptionTransform({
        encryptedFields: ["email", "ssn"],
        blindIndexedFields: ["email", "altEmail"],
        crypto,
      });

      const encA = await transform.encryptRecord(
        { id: "r1", email: "same@test.dev", altEmail: "same@test.dev", ssn: "999" },
        "users:tenant-a",
      );
      const encB = await transform.encryptRecord(
        { id: "r2", email: "same@test.dev", altEmail: "same@test.dev", ssn: "999" },
        "users:tenant-b",
      );
      assert.equal(encA.ok && encB.ok, true);
      if (!encA.ok || !encB.ok) {
        return;
      }

      // Tenant separation & field separation.
      assert.notEqual(encA.value["email__bidx"], encB.value["email__bidx"]);
      assert.notEqual(encA.value["email__bidx"], encA.value["altEmail__bidx"]);

      // Null update clears __bidx.
      const nullEnc = await transform.encryptRecord({ email: null }, "users:tenant-a", "r1");
      assert.equal(nullEnc.ok, true);
      assert.equal(nullEnc.value["email__bidx"], null);

      // rewriteWhereForBlindIndex handles eq / neq / in and rejects gt / contains / non-indexed encrypted fields.
      const rwOps = await transform.rewriteWhereForBlindIndex(
        { email: { eq: "same@test.dev", neq: "other@test.dev", in: ["same@test.dev", null] } },
        "users:tenant-a",
      );
      assert.equal(rwOps.ok, true);
      assert.equal("email" in (rwOps.value ?? {}), false);
      const bidxPred = rwOps.value?.["email__bidx"];
      assert.equal(typeof bidxPred, "object");
      assert.notEqual(bidxPred, null);
      if (typeof bidxPred === "object" && bidxPred !== null) {
        assert.equal(Reflect.get(bidxPred, "eq"), encA.value["email__bidx"]);
        assert.notEqual(Reflect.get(bidxPred, "neq"), encA.value["email__bidx"]);
        assert.deepEqual(Reflect.get(bidxPred, "in"), [encA.value["email__bidx"], null]);
      }

      const rejectGt = await transform.rewriteWhereForBlindIndex(
        { email: { gt: "a@test.dev" } },
        "users:tenant-a",
      );
      assert.equal(rejectGt.ok, false);
      const rejectContains = await transform.rewriteWhereForBlindIndex(
        { email: { contains: "test" } },
        "users:tenant-a",
      );
      assert.equal(rejectContains.ok, false);
      const rejectNonIndexed = await transform.rewriteWhereForBlindIndex(
        { ssn: "999" },
        "users:tenant-a",
      );
      assert.equal(rejectNonIndexed.ok, false);

      // Key rotation + reEncryptStaleFields rotates ciphertext and remains decryptable.
      const rotKeyRes = await crypto.rotateKey("fieldEncryption");
      assert.equal(rotKeyRes.ok, true);

      const reEncrypted = await transform.reEncryptStaleFields(encA.value, "users:tenant-a");
      assert.equal(reEncrypted.ok, true);
      assert.deepEqual([...reEncrypted.value.rotatedFields].toSorted(), ["email", "ssn"]);
      assert.notEqual(reEncrypted.value.record["ssn"], encA.value["ssn"]);

      // Second pass reports no stale fields.
      const secondPass = await transform.reEncryptStaleFields(
        reEncrypted.value.record,
        "users:tenant-a",
      );
      assert.equal(secondPass.ok, true);
      assert.deepEqual(secondPass.value.rotatedFields, []);

      const decryptedAfterRotation = await transform.decryptRecord(
        reEncrypted.value.record,
        "users:tenant-a",
      );
      assert.equal(decryptedAfterRotation.ok, true);
      assert.equal(decryptedAfterRotation.value["ssn"], "999");
      assert.equal(decryptedAfterRotation.value["email"], "same@test.dev");
    });
  });

  void describe("ConsistencyRouter & QueryGuardrails", () => {
    void it("fails safe to primary on NaN lag and enforces cross-request session stickiness TTL", () => {
      const clock = new DeterministicClock(1_700_000_000_000, 5000);
      const ambientContext = new AmbientContextStore();
      const baseDb = new InMemoryDatabaseAdapter();
      let reportedLag = Number.NaN;
      const lagDb: RelationalStorePort = {
        name: baseDb.name,
        capabilities: baseDb.capabilities,
        ping: async (signal) => baseDb.ping(signal),
        findById: async (col, id, opts) => baseDb.findById(col, id, opts),
        findMany: async (col, opts) => baseDb.findMany(col, opts),
        sum: async (col, field, opts) => baseDb.sum(col, field, opts),
        count: async (col, opts) => baseDb.count(col, opts),
        insert: async (col, rec, opts) => baseDb.insert(col, rec, opts),
        update: async (col, id, patch, opts) => baseDb.update(col, id, patch, opts),
        softDelete: async (col, id, ts, opts) => baseDb.softDelete(col, id, ts, opts),
        hardDelete: async (col, id, opts) => baseDb.hardDelete(col, id, opts),
        appendOutboxMessages: async (msgs, opts) => baseDb.appendOutboxMessages(msgs, opts),
        fetchPendingOutboxMessages: async (size, now, opts) =>
          baseDb.fetchPendingOutboxMessages(size, now, opts),
        updateOutboxMessage: async (id, patch, opts) => baseDb.updateOutboxMessage(id, patch, opts),
        withNative: async (opts, fn) => baseDb.withNative(opts, fn),
        getReplicaLagMs: () => reportedLag,
        verifySchemaChecksums: async (expected) => baseDb.verifySchemaChecksums(expected),
        dispose: async () => baseDb.dispose(),
      };

      const router = new ConsistencyRouter({
        ambientContext,
        database: lagDb,
        clock,
        maxReplicaLagMs: 100,
        sessionStickinessTtlMs: 300,
      });

      // NaN lag fails safe to primary.
      const nanRoute = router.resolve("eventual", "orders:t1");
      assert.equal(nanRoute.target, "primary");
      assert.equal(nanRoute.lagExceeded, true);

      // Healthy lag routes eventual and clean readYourWrites to replica.
      reportedLag = 20;
      assert.equal(router.resolve("readYourWrites", "orders:t1").target, "replica");

      // Cross-request session stickiness routes to primary within TTL, then expires to replica.
      router.recordSessionWrite("sess-1", "orders:t1");
      assert.equal(
        router.resolve({
          consistency: "readYourWrites",
          scopeKey: "orders:t1",
          sessionKey: "sess-1",
        }).target,
        "primary",
      );
      assert.equal(
        router.resolve({
          consistency: "readYourWrites",
          scopeKey: "orders:t1",
          sessionKey: "sess-2",
        }).target,
        "replica",
      );

      clock.advanceBy(301);
      assert.equal(
        router.resolve({
          consistency: "readYourWrites",
          scopeKey: "orders:t1",
          sessionKey: "sess-1",
        }).target,
        "replica",
      );
    });

    void it("enforces limit bounds, non-empty predicate checks, maxInClauseSize, forbiddenOperators, and allowedOrderByFields", () => {
      const guardrails = new QueryGuardrails({
        maxPageSize: 50,
        maxInClauseSize: 2,
        forbiddenOperators: ["contains"],
        allowedOrderByFields: ["amount", "status"],
      });

      // Invalid limits: NaN, 0, > max.
      assert.equal(
        guardrails.validateListQuery<OrderRecord>({ limit: Number.NaN, allowFullScan: true }, false)
          .ok,
        false,
      );
      assert.equal(
        guardrails.validateListQuery<OrderRecord>({ limit: 0, allowFullScan: true }, false).ok,
        false,
      );
      assert.equal(
        guardrails.validateListQuery<OrderRecord>({ limit: 51, allowFullScan: true }, false).ok,
        false,
      );

      // Rejects vacuous predicates as full scans when tenantScoped is false.
      assert.equal(
        guardrails.validateListQuery<Record<string, unknown>>(
          { where: { status: undefined } },
          false,
        ).ok,
        false,
      );
      assert.equal(
        guardrails.validateListQuery<OrderRecord>({ where: { status: {} } }, false).ok,
        false,
      );

      // Enforces maxInClauseSize, forbiddenOperators, allowedOrderByFields.
      assert.equal(
        guardrails.validateListQuery<OrderRecord>(
          { where: { status: { in: ["a", "b", "c"] } } },
          true,
        ).ok,
        false,
      );
      assert.equal(
        guardrails.validateListQuery<OrderRecord>({ where: { status: { contains: "pen" } } }, true)
          .ok,
        false,
      );
      assert.equal(
        guardrails.validateListQuery<OrderRecord>(
          { where: { status: "open" }, orderBy: { field: "email", direction: "asc" } },
          true,
        ).ok,
        false,
      );

      // Valid query passes.
      const valid = guardrails.validateListQuery<OrderRecord>(
        {
          where: { status: { in: ["open", "paid"] } },
          orderBy: { field: "amount", direction: "desc" },
          limit: 25,
        },
        false,
      );
      assert.deepEqual(valid, ok({ limit: 25 }));
    });
  });

  void describe("RepositoryTypedStore", () => {
    void it("keeps tenantId undefined for tenantScoped: false, strips immutable update fields, and rejects soft-deleted updates", async () => {
      const clock = new DeterministicClock(1_700_000_000_000, 1000);
      const ids = new DeterministicIdGenerator();
      const ambientContext = new AmbientContextStore();
      const db = new InMemoryDatabaseAdapter();

      try {
        const globalStore = new RepositoryTypedStore<OrderRecord>(
          {
            collection: "global_orders",
            tenantScoped: false,
            queryGuardrails: { maxInClauseSize: 2, forbiddenOperators: ["contains"] },
            methods: ({ store }) => store,
          },
          { database: db, ambientContext, clock, ids },
        );

        await ambientContext.run(createFrame({ tenantId: "tenant-x" }), async () => {
          const inserted = await globalStore.insert({ id: "ord-1", status: "open", amount: 100 });
          assert.equal(inserted.ok, true);
          assert.equal(inserted.value.tenantId, undefined);
          assert.equal(db.getRawRecord("global_orders", "ord-1")?.["tenantId"], undefined);

          // update() strips immutable fields (tenantId / deletedAt / version).
          const updated = await globalStore.update("ord-1", {
            status: "paid",
            tenantId: "hijack-tenant",
            deletedAt: "2026-01-01T00:00:00.000Z",
            version: 999,
          });
          assert.equal(updated.ok, true);
          assert.equal(updated.value.status, "paid");
          assert.equal(updated.value.tenantId, undefined);
          assert.equal(updated.value.deletedAt, null);
          assert.equal(updated.value.version, 2);

          // Soft delete then attempt update -> RECORD_DELETED.
          const deleted = await globalStore.softDelete("ord-1");
          assert.deepEqual(deleted, ok(true));

          const afterDelete = await globalStore.update("ord-1", { status: "shipped" });
          assert.equal(afterDelete.ok, false);
          assert.equal(afterDelete.error.code, "RECORD_DELETED");

          // sum() and count() enforce guardrails (unbounded full scan & forbidden operators).
          assert.equal((await globalStore.sum("amount")).ok, false);
          assert.equal((await globalStore.count()).ok, false);
          assert.equal(
            (await globalStore.sum("amount", { where: { status: { contains: "op" } } })).ok,
            false,
          );
          assert.equal(
            (await globalStore.count({ where: { status: { in: ["a", "b", "c"] } } })).ok,
            false,
          );
        });
      } finally {
        await db.dispose();
      }
    });

    void it("bypasses stale cache on findById({ consistency: 'primary' }) and enforces runtime tenantScopeAttested in withNative", async () => {
      const clock = new DeterministicClock(1_700_000_000_000, 1000);
      const ids = new DeterministicIdGenerator();
      const ambientContext = new AmbientContextStore();
      const db = new InMemoryDatabaseAdapter();
      const cache = new InMemoryCacheAdapter(clock);

      try {
        const store = new RepositoryTypedStore<OrderRecord>(
          {
            collection: "orders",
            tenantScoped: true,
            cache: { mode: "read-through", ttlMs: 10_000, ttlJitterPercent: 0 },
            methods: ({ store: s }) => s,
          },
          { database: db, cache, ambientContext, clock, ids, sessionStickinessTtlMs: 0 },
        );

        // Seed row directly so no session write stickiness is recorded.
        await db.insert("orders", {
          id: "ord-cache",
          tenantId: "tenant-a",
          status: "v1",
          amount: 10,
          version: 1,
          deletedAt: null,
        });

        await ambientContext.run(createFrame({ tenantId: "tenant-a", actor: null }), async () => {
          // Warm L1 + L2 cache via eventual read.
          const cachedFirst = await store.findById("ord-cache", { consistency: "eventual" });
          assert.equal(cachedFirst.ok && cachedFirst.value?.status, "v1");

          // Mutate underlying DB out-of-band so cache is now stale.
          await db.update("orders", "ord-cache", { status: "v2-fresh" }, { tenantId: "tenant-a" });

          const staleRead = await store.findById("ord-cache", { consistency: "eventual" });
          assert.equal(staleRead.ok && staleRead.value?.status, "v1");

          // consistency: "primary" must bypass stale cache and read fresh primary state.
          const primaryRead = await store.findById("ord-cache", { consistency: "primary" });
          assert.equal(primaryRead.ok && primaryRead.value?.status, "v2-fresh");

          // withNative runtime tenantScopeAttested check.
          let nativeInvoked = false;
          const badOpts: NativeEscapeHatchOptions = {
            vendor: "postgres",
            operation: "raw",
            tenantScopeAttested: true,
          };
          Object.defineProperty(badOpts, "tenantScopeAttested", {
            value: false,
            enumerable: true,
            configurable: true,
            writable: true,
          });
          const rejected = await store.withNative(badOpts, async () => {
            nativeInvoked = true;
            await Promise.resolve();
            return "nope";
          });
          assert.equal(rejected.ok, false);
          assert.equal(rejected.error.code, "TENANT_SCOPE_ATTESTATION_REQUIRED");
          assert.equal(nativeInvoked, false);

          const allowed = await store.withNative(
            { vendor: "postgres", operation: "raw", tenantScopeAttested: true },
            async () => {
              nativeInvoked = true;
              await Promise.resolve();
              return "ok-native";
            },
          );
          assert.deepEqual(allowed, ok("ok-native"));
          assert.equal(nativeInvoked, true);
        });
      } finally {
        await cache.dispose();
        await db.dispose();
      }
    });
  });
});
