import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { InMemoryCacheAdapter } from "../../../dist/database-cache/index.js";
import { createToken } from "../../../dist/di/index.js";
import { DeterministicClock, DeterministicIdGenerator } from "../../../dist/domain/index.js";
import { AmbientContextStore } from "../../../dist/execution-context/index.js";
import {
  defineInternalService,
  DistributedLockManager,
  InMemoryEntityAuthorization,
} from "../../../dist/internal-service/index.js";
import { AuditLedger } from "../../../dist/observability/index.js";
import { domainConflict, err, ok, transientFault } from "../../../dist/result-pipeline/index.js";

import type { ModuleDescriptor } from "../../../dist/di/index.js";
import type { ExecutionContextFrame } from "../../../dist/execution-context/index.js";
import type {
  AuthenticatedActor,
  AuditEntryRecord,
  LockHandle,
  LockPort,
} from "../../../dist/ports/index.js";
import type { PlatformFault, Result } from "../../../dist/result-pipeline/index.js";

function makeActor(overrides: Partial<AuthenticatedActor> = {}): AuthenticatedActor {
  return {
    subjectId: "user-1",
    scopes: ["ledger:write"],
    roles: ["operator"],
    authMethod: "ml-dsa-jwt",
    attributes: {},
    ...overrides,
  };
}

function makeFrame(overrides: Partial<ExecutionContextFrame> = {}): ExecutionContextFrame {
  return {
    correlationId: "corr-internal",
    traceId: "0123456789abcdef0123456789abcdef",
    spanId: "0123456789abcdef",
    tenantId: "tenant-alpha",
    tenantTier: "enterprise",
    actor: makeActor(),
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

async function waitForAbort(signal: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const guard = setTimeout(() => {
      reject(new Error("Expected lockSignal to abort on renewal failure."));
    }, 2000);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(guard);
        resolve();
      },
      { once: true },
    );
  });
}

async function neverRun() {
  await Promise.resolve();
  return ok("never");
}

async function okRelease() {
  await Promise.resolve();
  return ok(undefined);
}

class SpyAuditLedger extends AuditLedger {
  readonly calls: Array<{
    readonly action: string;
    readonly entityType: string;
    readonly entityId: string;
    readonly after?: unknown;
  }> = [];
  failNextWith: PlatformFault | null = null;

  override async record(input: {
    readonly action: string;
    readonly entityType: string;
    readonly entityId: string;
    readonly before?: unknown;
    readonly after?: unknown;
  }): Promise<Result<AuditEntryRecord, PlatformFault>> {
    this.calls.push({
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      after: input.after,
    });
    if (this.failNextWith !== null) {
      const fault = this.failNextWith;
      this.failNextWith = null;
      return err(fault);
    }
    return super.record(input);
  }
}

void describe("Layer 4 — Internal Service", () => {
  void describe("InMemoryEntityAuthorization", () => {
    void it("enforces default-deny and tenant/actor isolation", async () => {
      const authz = new InMemoryEntityAuthorization();
      const actor = makeActor();

      // Default-deny when no rules match
      const noRules = await authz.authorize({
        actor,
        tenantId: "tenant-a",
        action: "read",
        entityType: "invoice",
        entityId: "inv-1",
        resource: { id: "inv-1", tenantId: "tenant-a" },
      });
      assert.equal(noRules.ok, false);
      assert.equal(noRules.error.code, "ENTITY_ACCESS_DENIED");

      authz.registerRule("invoice", "read", () => true);

      // Null actor rejected
      const nullActor = await authz.authorize({
        actor: null,
        tenantId: "tenant-a",
        action: "read",
        entityType: "invoice",
        entityId: "inv-1",
        resource: { id: "inv-1", tenantId: "tenant-a" },
      });
      assert.equal(nullActor.ok, false);
      assert.equal(nullActor.error.code, "ENTITY_ACCESS_DENIED");

      // Cross-tenant resource rejected even with allow-all rule
      const crossTenant = await authz.authorize({
        actor,
        tenantId: "tenant-a",
        action: "read",
        entityType: "invoice",
        entityId: "inv-2",
        resource: { id: "inv-2", tenantId: "tenant-b" },
      });
      assert.equal(crossTenant.ok, false);
      assert.equal(crossTenant.error.code, "ENTITY_ACCESS_DENIED");

      // Same tenant succeeds
      const sameTenant = await authz.authorize({
        actor,
        tenantId: "tenant-a",
        action: "read",
        entityType: "invoice",
        entityId: "inv-1",
        resource: { id: "inv-1", tenantId: "tenant-a" },
      });
      assert.equal(sameTenant.ok, true);
    });

    void it("stacks multiple rules without overwriting, enforces deny-overrides, supports wildcards, and fails closed on throwing async predicates", async () => {
      const authz = new InMemoryEntityAuthorization();
      const actor = makeActor({ subjectId: "owner-1", roles: ["auditor"] });

      // Two rules on same (entityType, action) both coexist
      authz.registerRule("account", "update", ({ actor: a }) => a?.subjectId === "other-user");
      authz.registerRule("account", "update", async ({ actor: a }) => {
        await Promise.resolve();
        return a?.roles.includes("auditor") === true;
      });

      const stackedOk = await authz.authorize({
        actor,
        tenantId: "tenant-a",
        action: "update",
        entityType: "account",
        entityId: "acc-1",
        resource: { tenantId: "tenant-a", frozen: false },
      });
      assert.equal(stackedOk.ok, true);

      // Deny-overrides precedence (via wildcard entity/action)
      authz.registerDenyRule(
        "account",
        "*",
        ({ resource }) =>
          typeof resource === "object" &&
          resource !== null &&
          "frozen" in resource &&
          resource.frozen === true,
      );
      const deniedFrozen = await authz.authorize({
        actor,
        tenantId: "tenant-a",
        action: "update",
        entityType: "account",
        entityId: "acc-1",
        resource: { tenantId: "tenant-a", frozen: true },
      });
      assert.equal(deniedFrozen.ok, false);
      assert.equal(deniedFrozen.error.code, "ENTITY_ACCESS_DENIED");

      // Wildcard ("*", "inspect") allows across entity types
      authz.registerRule("*", "inspect", () => true);
      const wildcardOk = await authz.authorize({
        actor,
        tenantId: "tenant-a",
        action: "inspect",
        entityType: "ledger",
        entityId: "l-1",
        resource: { tenantId: "tenant-a" },
      });
      assert.equal(wildcardOk.ok, true);

      // Throwing async predicate fails closed
      authz.registerRule("secret", "read", async () => {
        await Promise.resolve();
        throw new Error("policy engine unreachable");
      });
      const threw = await authz.authorize({
        actor,
        tenantId: "tenant-a",
        action: "read",
        entityType: "secret",
        entityId: "s-1",
        resource: { tenantId: "tenant-a" },
      });
      assert.equal(threw.ok, false);
      assert.equal(threw.error.code, "ENTITY_ACCESS_DENIED");
    });
  });

  void describe("DistributedLockManager", () => {
    void it("propagates fencing tokens, supports tenantScoped prefixing, and releases locks on Ok, Err, and throw", async () => {
      const clock = new DeterministicClock(10_000, 1000);
      const cache = new InMemoryCacheAdapter(clock);
      const ambientContext = new AmbientContextStore();
      const acquiredKeys: string[] = [];
      let releaseCount = 0;

      const spyLockPort: LockPort = {
        name: "spy-lock",
        capabilities: cache.capabilities,
        acquire: async (resourceKey, options) => {
          acquiredKeys.push(resourceKey);
          const res = await cache.acquire(resourceKey, options);
          if (!res.ok || res.value === null) {
            return res;
          }
          const inner = res.value;
          const wrapped: LockHandle = {
            ...inner,
            release: async () => {
              releaseCount += 1;
              return inner.release();
            },
          };
          return ok(wrapped);
        },
        getCurrentFencingToken: async (key, options) => cache.getCurrentFencingToken(key, options),
      };

      const manager = new DistributedLockManager({
        lockPort: spyLockPort,
        ambientContext,
        clock,
        ids: new DeterministicIdGenerator(),
      });

      await ambientContext.run(makeFrame({ tenantId: "tenant-alpha" }), async () => {
        // 1. Ok + tenantScoped prefixing & dual fencing token propagation
        const okRes = await manager.withLock(
          "wallet:42",
          { ttlMs: 1000, tenantScoped: true },
          async (lock) => {
            await Promise.resolve();
            assert.equal(
              ambientContext.getFencingToken("tenant:tenant-alpha:wallet:42"),
              lock.fencingToken,
            );
            assert.equal(ambientContext.getFencingToken("wallet:42"), lock.fencingToken);
            return ok(lock.fencingToken);
          },
        );
        assert.equal(okRes.ok, true);
        assert.equal(acquiredKeys[0], "tenant:tenant-alpha:wallet:42");
        assert.equal(releaseCount, 1);

        // 2. Err releases lock
        const errRes = await manager.withLock("wallet:42", { ttlMs: 1000 }, async () => {
          await Promise.resolve();
          return err(domainConflict("INSUFFICIENT_FUNDS", "Low balance."));
        });
        assert.equal(errRes.ok, false);
        assert.equal(releaseCount, 2);

        // 3. Throw releases lock
        await assert.rejects(async () =>
          manager.withLock("wallet:42", { ttlMs: 1000 }, async () => {
            await Promise.resolve();
            throw new Error("critical failure");
          }),
        );
        assert.equal(releaseCount, 3);
      });
    });

    void it("validates invalid and NaN options with ValidationFault and honors deadlineSignal and options.signal during retries", async () => {
      const clock = new DeterministicClock(10_000, 1000);
      const cache = new InMemoryCacheAdapter(clock);
      const ambientContext = new AmbientContextStore();
      const manager = new DistributedLockManager({
        lockPort: cache,
        ambientContext,
        clock,
        ids: new DeterministicIdGenerator(),
      });

      const invalid = await manager.withLock<string, PlatformFault>(
        "   ",
        {
          ttlMs: Number.NaN,
          renewIntervalMs: 500,
          acquireTimeoutMs: -5,
          retryDelayMs: 0,
          retryBackoffMultiplier: 0.5,
          maxRetryDelayMs: -1,
        },
        neverRun,
      );
      assert.equal(invalid.ok, false);
      assert.equal(invalid.error.faultClass, "ValidationFault");
      assert.equal((invalid.error.fieldErrors?.length ?? 0) >= 5, true);

      // Hold the lock so retries enter sleep backoff
      const held = await cache.acquire("contended", { ownerId: "other", ttlMs: 10_000 });
      assert.equal(held.ok && held.value !== null, true);

      // Abort via options.signal -> LOCK_ACQUIRE_ABORTED
      const optAbort = new AbortController();
      setTimeout(() => {
        optAbort.abort();
      }, 15);
      const abortedByOption = await manager.withLock<string, PlatformFault>(
        "contended",
        { ttlMs: 1000, acquireTimeoutMs: 5000, retryDelayMs: 100, signal: optAbort.signal },
        neverRun,
      );
      assert.equal(abortedByOption.ok, false);
      assert.equal(abortedByOption.error.code, "LOCK_ACQUIRE_ABORTED");

      // Abort via ambient deadlineSignal -> DEADLINE_EXCEEDED
      const deadlineAbort = new AbortController();
      setTimeout(() => {
        deadlineAbort.abort();
      }, 15);
      const abortedByDeadline = await ambientContext.run(
        makeFrame({ deadlineSignal: deadlineAbort.signal }),
        async () =>
          manager.withLock<string, PlatformFault>(
            "contended",
            { ttlMs: 1000, acquireTimeoutMs: 5000, retryDelayMs: 100 },
            neverRun,
          ),
      );
      assert.equal(abortedByDeadline.ok, false);
      assert.equal(abortedByDeadline.error.code, "DEADLINE_EXCEEDED");
    });

    void it("detects lock loss during heartbeat renewal (ok(false) and err) and prevents release() throws from masking critical-section exceptions", async () => {
      const clock = new DeterministicClock(10_000, 1000);
      const ambientContext = new AmbientContextStore();

      const makeMockLockPort = (
        renewImpl: () => Promise<Result<boolean, PlatformFault>>,
        releaseImpl: () => Promise<Result<void, PlatformFault>>,
      ): LockPort => ({
        name: "mock-lock",
        capabilities: { distributedLocks: true },
        acquire: async (resourceKey, options) => {
          await Promise.resolve();
          return ok({
            resourceKey,
            ownerId: options.ownerId,
            fencingToken: 9,
            expiresAtMonotonicMs: clock.monotonicMs() + options.ttlMs,
            renew: renewImpl,
            release: releaseImpl,
          });
        },
        getCurrentFencingToken: async () => {
          await Promise.resolve();
          return ok(9);
        },
      });

      // 1. Heartbeat returns ok(false) -> aborts lockSignal and invokes onLockLost
      const lostReasons1: unknown[] = [];
      const mgrFalse = new DistributedLockManager({
        lockPort: makeMockLockPort(async () => {
          await Promise.resolve();
          return ok(false);
        }, okRelease),
        ambientContext,
        clock,
        ids: new DeterministicIdGenerator("a1"),
      });
      await mgrFalse.withLock(
        "res-1",
        {
          ttlMs: 100,
          renewIntervalMs: 15,
          onLockLost: (reason) => {
            lostReasons1.push(reason);
          },
        },
        async (_lock, lockSignal) => {
          await waitForAbort(lockSignal);
          assert.equal(lockSignal.aborted, true);
          return ok("aborted-cleanly");
        },
      );
      assert.equal(lostReasons1.length, 1);

      // 2. Heartbeat returns err(...) -> aborts lockSignal and invokes onLockLost & onRenewError
      const lostReasons2: unknown[] = [];
      const renewErrors: unknown[] = [];
      const mgrErr = new DistributedLockManager({
        lockPort: makeMockLockPort(async () => {
          await Promise.resolve();
          return err(transientFault("REDIS_LOST", "connection dropped"));
        }, okRelease),
        ambientContext,
        clock,
        ids: new DeterministicIdGenerator("a2"),
      });
      await mgrErr.withLock(
        "res-2",
        {
          ttlMs: 100,
          renewIntervalMs: 15,
          onLockLost: (reason) => {
            lostReasons2.push(reason);
          },
          onRenewError: (error) => {
            renewErrors.push(error);
          },
        },
        async (_lock, lockSignal) => {
          await waitForAbort(lockSignal);
          assert.equal(lockSignal.aborted, true);
          return ok("done");
        },
      );
      assert.equal(lostReasons2.length, 1);
      assert.equal(renewErrors.length, 1);

      // 3. release() throw must NOT mask critical-section exception
      const releaseErrors: unknown[] = [];
      const mgrReleaseThrow = new DistributedLockManager({
        lockPort: makeMockLockPort(
          async () => {
            await Promise.resolve();
            return ok(true);
          },
          async () => {
            await Promise.resolve();
            throw new Error("release network failure");
          },
        ),
        ambientContext,
        clock,
        ids: new DeterministicIdGenerator("a3"),
      });
      await assert.rejects(
        async () =>
          mgrReleaseThrow.withLock(
            "res-3",
            {
              ttlMs: 5000,
              onReleaseError: (error) => {
                releaseErrors.push(error);
              },
            },
            async () => {
              await Promise.resolve();
              throw new Error("primary business crash");
            },
          ),
        /primary business crash/,
      );
      assert.equal(releaseErrors.length, 1);
    });
  });

  void describe("defineInternalService", () => {
    void it("sets layer, exposes ambientContext, redacts PII/secrets in auditMethods, respects auditOnError & failOnAuditError, and rejects missing deps", async () => {
      const clock = new DeterministicClock(20_000);
      const ids = new DeterministicIdGenerator();
      const ambientContext = new AmbientContextStore();
      const cache = new InMemoryCacheAdapter(clock);
      const authz = new InMemoryEntityAuthorization();
      const spyAudit = new SpyAuditLedger({ clock, ids, ambientContext });

      const repoDesc: ModuleDescriptor<{ readonly find: () => string }> = {
        name: "ledgerRepo",
        token: createToken("ledgerRepo"),
        lifecycle: "singleton",
      };

      const descriptor = defineInternalService({
        name: "LedgerInternalService",
        inject: { repo: repoDesc },
        auditMethods: ["transfer", "failingOp"],
        auditOptions: { failOnAuditError: true },
        methods: ({ deps, ambientContext: ctxStore }) => ({
          currentTenant: async () => {
            await Promise.resolve();
            return `${deps.repo.find()}:${ctxStore.getCurrent()?.tenantId ?? "none"}`;
          },
          transfer: async (): Promise<
            Result<
              {
                readonly id: string;
                readonly email: string;
                readonly apiSecret: string;
                readonly amount: number;
              },
              PlatformFault
            >
          > => {
            await Promise.resolve();
            return ok({
              id: "tx-99",
              email: "alice@example.com",
              apiSecret: "super-secret-value",
              amount: 50,
            });
          },
          failingOp: async () => {
            await Promise.resolve();
            return err(domainConflict("DECLINED", "Insufficient balance."));
          },
        }),
      });

      assert.equal(descriptor.layer, "internal-service");

      // Missing injected dependency throws
      assert.throws(
        () =>
          descriptor.createInstance(
            {},
            { lockPort: cache, authz, ambientContext, clock, ids, audit: spyAudit },
          ),
        /Missing resolved dependency "ledgerRepo"/,
      );

      const instance = descriptor.createInstance(
        { ledgerRepo: { find: () => "ok" } },
        { lockPort: cache, authz, ambientContext, clock, ids, audit: spyAudit },
      );

      await ambientContext.run(makeFrame({ tenantId: "tenant-z" }), async () => {
        // Exposes ambientContext
        assert.equal(await instance.currentTenant(), "ok:tenant-z");

        // auditMethods redacts PII (email) and secret keys before audit.record()
        const transferRes = await instance.transfer();
        assert.equal(transferRes.ok, true);
        assert.equal(spyAudit.calls.length, 1);
        const serializedAfter = JSON.stringify(spyAudit.calls[0]?.after);
        assert.equal(serializedAfter.includes("alice@example.com"), false);
        assert.equal(serializedAfter.includes("super-secret-value"), false);
        assert.equal(serializedAfter.includes("[REDACTED:"), true);

        // Skips Err by default (auditOnError defaults to false)
        const failRes = await instance.failingOp();
        assert.equal(failRes.ok, false);
        assert.equal(spyAudit.calls.length, 1);

        // Honors failOnAuditError: returns audit fault when audit.record() fails
        spyAudit.failNextWith = transientFault("AUDIT_DOWN", "Ledger offline.");
        const failedAuditRes = await instance.transfer();
        assert.equal(failedAuditRes.ok, false);
        assert.equal(failedAuditRes.error.code, "AUDIT_DOWN");
      });

      // auditOnError: true audits Err results
      const errAuditedDesc = defineInternalService({
        name: "AuditedErrorService",
        inject: {},
        auditMethods: ["fail"],
        auditOptions: { auditOnError: true },
        methods: () => ({
          fail: async () => {
            await Promise.resolve();
            return err(domainConflict("DENIED", "Nope."));
          },
        }),
      });
      const errAudited = errAuditedDesc.createInstance(
        {},
        { lockPort: cache, authz, ambientContext, clock, ids, audit: spyAudit },
      );
      const callsBefore = spyAudit.calls.length;
      await errAudited.fail();
      assert.equal(spyAudit.calls.length, callsBefore + 1);
    });
  });
});
