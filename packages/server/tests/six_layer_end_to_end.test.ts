import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  AggregateRoot,
  createBrandedId,
  createTestRuntime,
  createToken,
  defineAclMapper,
  defineContract,
  defineController,
  defineInternalService,
  definePassthroughController,
  defineRepository,
  defineService,
  err,
  ok,
  schema,
} from "../dist/index.js";

import type { EntityId, Result } from "../dist/index.js";

type PayoutId = EntityId<"PayoutId">;

interface PayoutRecord {
  readonly id: string;
  readonly accountId: string;
  readonly destinationIban: string;
  readonly amountCents: number;
  readonly status: "pending" | "settled";
  readonly tenantId?: string;
  readonly version?: number;
  readonly deletedAt?: string | null;
}

class PayoutOrder extends AggregateRoot<
  PayoutId,
  { readonly accountId: string; readonly destinationIban: string; readonly amountCents: number }
> {
  private constructor(
    id: PayoutId,
    accountId: string,
    destinationIban: string,
    amountCents: number,
  ) {
    super(id, { accountId, destinationIban, amountCents });
  }

  static create(input: {
    readonly id: string;
    readonly accountId: string;
    readonly destinationIban: string;
    readonly amountCents: number;
    readonly nowMs: number;
    readonly eventId: string;
  }): Result<PayoutOrder, "InvalidIban" | "InvalidAmount"> {
    if (!input.destinationIban.startsWith("DE") || input.destinationIban.length < 12) {
      return err("InvalidIban");
    }
    if (input.amountCents <= 0) {
      return err("InvalidAmount");
    }
    const order = new PayoutOrder(
      createBrandedId("PayoutId", input.id),
      input.accountId,
      input.destinationIban,
      input.amountCents,
    );
    order.recordEvent({
      eventId: input.eventId,
      eventType: "PayoutCreated",
      aggregateId: order.id,
      aggregateType: "PayoutOrder",
      occurredAtMs: input.nowMs,
      version: order.version,
      payload: { accountId: input.accountId, amountCents: input.amountCents },
    });
    return ok(order);
  }

  get accountId(): string {
    return this.props.accountId;
  }

  get destinationIban(): string {
    return this.props.destinationIban;
  }

  get amountCents(): number {
    return this.props.amountCents;
  }
}

function asRecord(value: unknown): Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? { ...value } : {};
}

void describe("Six-Layer Microservice Platform End-to-End (Sections 4.1–4.6 & 6.5)", () => {
  void it("executes full 6-layer Payout workflow with auth, idempotency, encryption, blind index, UoW rollback-safe cache, and locks", async () => {
    const createPayoutContract = defineContract({
      name: "createPayout",
      protocol: "http",
      method: "POST",
      path: "/v1/payouts",
      version: "1.0.0",
      auth: { required: true, scopes: ["payouts:write"], roles: ["treasurer"] },
      rateLimit: { maxRequests: 10, windowMs: 60_000, keyBy: "tenant" },
      idempotency: { required: true, ttlMs: 60_000 },
      deprecation: {
        deprecatedAtIso: "2026-01-01T00:00:00Z",
        sunsetAtIso: "2028-01-01T00:00:00Z",
        successorPath: "/v2/payouts",
      },
      audit: true,
      input: schema.object({
        accountId: schema.string().min(3),
        destinationIban: schema.string().pii().encrypted().blindIndexed(),
        amountCents: schema.int().min(1),
        simulateRollback: schema.boolean().optional(),
      }),
      output: schema.object({
        payoutId: schema.string(),
        status: schema.enum(["pending", "settled"]),
        amountCents: schema.int(),
      }),
      errors: ["InvalidIban", "InvalidAmount", "DailyLimitExceeded", "ForcedRollback"] as const,
    });

    const getPayoutContract = defineContract({
      name: "getPayout",
      protocol: "http",
      method: "GET",
      path: "/v1/payouts/:payoutId",
      version: "1.0.0",
      auth: { required: true, scopes: ["payouts:read"] },
      input: schema.object({ payoutId: schema.string() }),
      output: schema.object({
        payoutId: schema.string(),
        destinationIban: schema.string(),
        amountCents: schema.int(),
      }),
      errors: ["PayoutNotFound"] as const,
    });

    const payoutRepo = defineRepository<
      PayoutRecord,
      {
        readonly saveOrder: (order: PayoutOrder) => Promise<Result<PayoutRecord, "StoreError">>;
        readonly findById: (id: string) => Promise<PayoutRecord | null>;
        readonly findByIban: (iban: string) => Promise<readonly PayoutRecord[]>;
        readonly sumAccountPayouts: (accountId: string) => Promise<number>;
        readonly softDeleteById: (id: string) => Promise<boolean>;
        readonly nativeCount: () => Promise<number>;
      }
    >({
      name: "payoutRepo",
      collection: "payouts",
      tenantScoped: true,
      encryptedFields: ["destinationIban"],
      blindIndexedFields: ["destinationIban"],
      cache: { mode: "cache-aside", ttlMs: 30_000, ttlJitterPercent: 10 },
      requiredCapabilities: ["acidTransactions", "savepoints"],
      methods: ({ store }) => ({
        saveOrder: async (order) => {
          const saved = await store.saveAggregate(
            order,
            {
              id: order.id,
              accountId: order.accountId,
              destinationIban: order.destinationIban,
              amountCents: order.amountCents,
              status: "pending",
            },
            { isNew: true, fencingKey: `account:${order.accountId}`, eventTopic: "payout.events" },
          );
          if (!saved.ok) {
            return err("StoreError");
          }
          return ok(saved.value);
        },
        findById: async (id) => {
          const res = await store.findById(id, { consistency: "readYourWrites" });
          return res.ok ? res.value : null;
        },
        findByIban: async (iban) => {
          const res = await store.findMany({ where: { destinationIban: iban } });
          return res.ok ? res.value.items : [];
        },
        sumAccountPayouts: async (accountId) => {
          const res = await store.sum("amountCents", { where: { accountId } });
          return res.ok ? res.value : 0;
        },
        softDeleteById: async (id) => {
          const res = await store.softDelete(id);
          return res.ok && res.value;
        },
        nativeCount: async () => {
          const res = await store.withNative(
            { vendor: "postgres", operation: "countPayouts", tenantScopeAttested: true },
            async (client) => {
              await Promise.resolve();
              return client instanceof Map ? client.size : 0;
            },
          );
          return res.ok ? res.value : 0;
        },
      }),
    });

    const ledgerInternal = defineInternalService({
      name: "ledgerInternal",
      inject: { repo: payoutRepo },
      auditMethods: ["recordPayout"],
      methods: ({ deps, locks }) => ({
        recordPayout: async (
          order: PayoutOrder,
        ): Promise<Result<PayoutOrder, "DailyLimitExceeded">> => {
          const locked = await locks.withLock(
            `account:${order.accountId}`,
            { ttlMs: 2000 },
            async () => {
              const totalToday = await deps.repo.sumAccountPayouts(order.accountId);
              if (totalToday + order.amountCents > 10_000) {
                return err("DailyLimitExceeded" as const);
              }
              const saved = await deps.repo.saveOrder(order);
              if (!saved.ok) {
                return err("DailyLimitExceeded" as const);
              }
              return ok(order);
            },
          );
          if (!locked.ok) {
            return err("DailyLimitExceeded");
          }
          return ok(locked.value);
        },
        getPayout: async (id: string) => deps.repo.findById(id),
        findByIban: async (iban: string) => deps.repo.findByIban(iban),
        softDelete: async (id: string) => deps.repo.softDeleteById(id),
        nativeCount: async () => deps.repo.nativeCount(),
      }),
    });

    const payoutService = defineService({
      name: "payoutService",
      inject: { ledger: ledgerInternal },
      requiredCapabilities: ["acidTransactions"],
      methods: ({ deps, tx, clock, ids }) => {
        const mapper = defineAclMapper({
          toDomain: (dto: {
            readonly accountId: string;
            readonly destinationIban: string;
            readonly amountCents: number;
          }) =>
            PayoutOrder.create({
              id: ids.nextId(),
              accountId: dto.accountId,
              destinationIban: dto.destinationIban,
              amountCents: dto.amountCents,
              nowMs: clock.nowMs(),
              eventId: ids.nextId(),
            }),
          toDto: (domain: PayoutOrder) => ({
            payoutId: domain.id,
            status: "pending" as const,
            amountCents: domain.amountCents,
            internalSecretNotInContract: "must-be-stripped-on-egress",
          }),
        });

        return {
          createPayout: async (input: {
            readonly accountId: string;
            readonly destinationIban: string;
            readonly amountCents: number;
            readonly simulateRollback?: boolean;
          }): Promise<
            Result<
              {
                readonly payoutId: string;
                readonly status: "pending" | "settled";
                readonly amountCents: number;
              },
              "InvalidIban" | "InvalidAmount" | "DailyLimitExceeded" | "ForcedRollback"
            >
          > => {
            const domainRes = mapper.toDomain(input);
            if (!domainRes.ok) {
              return err(domainRes.error);
            }
            const order = domainRes.value;
            const txOutcome = await tx.run(async () => {
              const recorded = await deps.ledger.recordPayout(order);
              if (!recorded.ok) {
                return err(recorded.error);
              }
              if (input.simulateRollback === true) {
                return err("ForcedRollback" as const);
              }
              return ok(mapper.toDto(recorded.value));
            });
            if (!txOutcome.ok) {
              if (
                txOutcome.error === "DailyLimitExceeded" ||
                txOutcome.error === "ForcedRollback"
              ) {
                return err(txOutcome.error);
              }
              return err("DailyLimitExceeded");
            }
            return ok(txOutcome.value);
          },
          getPayout: async (input: { readonly payoutId: string }) => {
            const found = await deps.ledger.getPayout(input.payoutId);
            if (found === null) {
              return err("PayoutNotFound" as const);
            }
            return ok({
              payoutId: found.id,
              destinationIban: found.destinationIban,
              amountCents: found.amountCents,
            });
          },
        };
      },
    });

    const createPayoutController = defineController({
      contract: createPayoutContract,
      inject: { payouts: payoutService },
      handle: async ({ input, deps }) => deps.payouts.createPayout(input),
    });
    const getPayoutController = definePassthroughController({
      contract: getPayoutContract,
      service: payoutService,
      method: "getPayout",
    });

    const env = createTestRuntime({
      repositories: [payoutRepo],
      internalServices: [ledgerInternal],
      services: [payoutService],
      controllers: [createPayoutController, getPayoutController],
    });
    const started = await env.runtime.start();
    assert.equal(started.ok, true);

    const nowSec = Math.floor(env.clock.nowMs() / 1000);
    const tokRes = await env.runtime.tokenCodec.issue({
      sub: "treasurer-1",
      tenantId: "tenant-alpha",
      scopes: ["payouts:write", "payouts:read"],
      roles: ["treasurer"],
      iat: nowSec,
      exp: nowSec + 600,
    });
    if (!tokRes.ok) {
      assert.fail("Expected token issuance to succeed");
    }
    const authHeaders = { authorization: `Bearer ${tokRes.value.token}` };

    const unauth = await env.runtime.dispatch({
      protocol: "http",
      method: "POST",
      path: "/v1/payouts",
      headers: {},
      query: {},
      params: {},
      body: { accountId: "acc-1", destinationIban: "DE89370400440532013000", amountCents: 2500 },
      rawBodyBytes: 80,
      remoteIp: "127.0.0.1",
      signal: new AbortController().signal,
    });
    assert.equal(unauth.statusCode, 401);
    assert.equal(unauth.headers["content-type"]?.includes("application/problem+json"), true);

    const created = await env.runtime.dispatch({
      protocol: "http",
      method: "POST",
      path: "/v1/payouts",
      headers: { ...authHeaders, "idempotency-key": "idem-pay-1" },
      query: {},
      params: {},
      body: {
        accountId: "acc-1",
        destinationIban: "DE89370400440532013000",
        amountCents: 2500,
        rogueExtraField: "strip-me",
      },
      rawBodyBytes: 120,
      remoteIp: "127.0.0.1",
      signal: new AbortController().signal,
    });
    assert.equal(created.statusCode, 200);
    assert.ok(created.headers["strict-transport-security"] !== undefined);
    assert.ok(created.headers["sunset"] !== undefined);
    const createdBody = asRecord(created.body);
    assert.equal("internalSecretNotInContract" in createdBody, false);
    const payoutId = typeof createdBody["payoutId"] === "string" ? createdBody["payoutId"] : "";
    assert.ok(payoutId.length > 0);

    const rawStored = env.database.getRawRecord("payouts", payoutId);
    assert.ok(rawStored !== undefined);
    assert.ok(
      typeof rawStored["destinationIban"] === "string" &&
        rawStored["destinationIban"].startsWith("vqenc:v1:"),
    );
    assert.equal(typeof rawStored["destinationIban__bidx"], "string");

    const fetched = await env.runtime.dispatch({
      protocol: "http",
      method: "GET",
      path: `/v1/payouts/${payoutId}`,
      headers: authHeaders,
      query: {},
      params: {},
      body: undefined,
      rawBodyBytes: 0,
      remoteIp: "127.0.0.1",
      signal: new AbortController().signal,
    });
    assert.equal(fetched.statusCode, 200);
    assert.equal(asRecord(fetched.body)["destinationIban"], "DE89370400440532013000");

    const replayed = await env.runtime.dispatch({
      protocol: "http",
      method: "POST",
      path: "/v1/payouts",
      headers: { ...authHeaders, "idempotency-key": "idem-pay-1" },
      query: {},
      params: {},
      body: { accountId: "acc-1", destinationIban: "DE89370400440532013000", amountCents: 2500 },
      rawBodyBytes: 80,
      remoteIp: "127.0.0.1",
      signal: new AbortController().signal,
    });
    assert.equal(replayed.statusCode, 200);
    assert.equal(replayed.headers["x-idempotency-replayed"], "true");
    assert.equal(asRecord(replayed.body)["payoutId"], payoutId);

    const mismatch = await env.runtime.dispatch({
      protocol: "http",
      method: "POST",
      path: "/v1/payouts",
      headers: { ...authHeaders, "idempotency-key": "idem-pay-1" },
      query: {},
      params: {},
      body: { accountId: "acc-1", destinationIban: "DE89370400440532013000", amountCents: 9999 },
      rawBodyBytes: 80,
      remoteIp: "127.0.0.1",
      signal: new AbortController().signal,
    });
    assert.equal(mismatch.statusCode, 409);
    assert.equal(asRecord(mismatch.body)["code"], "IDEMPOTENCY_PAYLOAD_MISMATCH");

    const rolledBack = await env.runtime.dispatch({
      protocol: "http",
      method: "POST",
      path: "/v1/payouts",
      headers: { ...authHeaders, "idempotency-key": "idem-rb-1" },
      query: {},
      params: {},
      body: {
        accountId: "acc-1",
        destinationIban: "DE89370400440532013000",
        amountCents: 1000,
        simulateRollback: true,
      },
      rawBodyBytes: 100,
      remoteIp: "127.0.0.1",
      signal: new AbortController().signal,
    });
    assert.equal(rolledBack.statusCode, 422);
    const allInDb = await env.database.count("payouts", { tenantId: "tenant-alpha" });
    assert.equal(allInDb.ok, true);
    assert.equal(allInDb.value, 1);

    const internalInst = env.runtime.container.resolve(ledgerInternal.token);
    await env.runtime.ambientContext.run(
      {
        correlationId: "corr-bidx",
        traceId: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        spanId: "bbbbbbbbbbbbbbbb",
        tenantId: "tenant-alpha",
        tenantTier: "enterprise",
        actor: null,
        deadlineSignal: new AbortController().signal,
        deadlineAtMonotonicMs: 99_999,
        idempotencyKey: null,
        activeTransaction: null,
        isPublicRoute: false,
        recentWrites: new Map(),
        fencingTokens: new Map(),
      },
      async () => {
        const matches = await internalInst.findByIban("DE89370400440532013000");
        assert.equal(matches.length, 1);
        assert.equal(matches[0]?.id, payoutId);
        const nativeCnt = await internalInst.nativeCount();
        assert.ok(nativeCnt >= 1);
        assert.equal(await internalInst.softDelete(payoutId), true);
        assert.equal(await internalInst.getPayout(payoutId), null);
      },
    );

    env.runtime.lagMonitor.setForcedOverloadForTesting(true);
    const shed = await env.runtime.dispatch({
      protocol: "http",
      method: "GET",
      path: `/v1/payouts/${payoutId}`,
      headers: authHeaders,
      query: {},
      params: {},
      body: undefined,
      rawBodyBytes: 0,
      remoteIp: "127.0.0.1",
      signal: new AbortController().signal,
    });
    assert.equal(shed.statusCode, 503);
    assert.ok(shed.headers["retry-after"] !== undefined);
    env.runtime.lagMonitor.setForcedOverloadForTesting(false);

    const relayedEvents: unknown[] = [];
    env.broker.subscribe("payout.events", async (msg) => {
      await Promise.resolve();
      relayedEvents.push(msg.payload);
      return ok(undefined);
    });
    const relayRes = await env.runtime.outboxRelay.relayOnce();
    assert.equal(relayRes.dispatched, 1);
    assert.equal(relayedEvents.length, 1);

    const shutdownSteps = await env.runtime.stop();
    assert.deepEqual(shutdownSteps, [
      "readiness-failed",
      "ingress-drained",
      "queues-paused",
      "telemetry-flushed",
      "resources-disposed",
    ]);
  });

  void it("preserves requestScoped DI across nested spans and enforces Layer 2 security on streaming controllers", async () => {
    const reqToken = createToken<{ readonly instanceId: string }>("reqScopeProbe");
    let createdCount = 0;

    const streamContract = defineContract({
      name: "watchPayouts",
      protocol: "sse",
      path: "/v1/payouts/:accountId/stream",
      auth: { required: true, scopes: ["payouts:read"] },
      input: schema.object({ accountId: schema.string().min(3) }),
      output: schema.object({ accountId: schema.string(), seq: schema.int() }),
      errors: [] as const,
    });

    const streamController = defineController({
      contract: streamContract,
      inject: {},
      handle: async ({ input }) => {
        await Promise.resolve();
        return ok({ accountId: input.accountId, seq: 0 });
      },
      async *stream({ input }) {
        await Promise.resolve();
        yield { accountId: input.accountId, seq: 1 };
      },
    });

    const env = createTestRuntime({ controllers: [streamController] });
    env.runtime.container.register({
      token: reqToken,
      lifecycle: "requestScoped",
      factory: () => {
        createdCount += 1;
        return { instanceId: `req-${createdCount}` };
      },
    });
    const started = await env.runtime.start();
    assert.equal(started.ok, true);

    try {
      env.runtime.ambientContext.run(
        {
          correlationId: "corr-scope",
          traceId: "11111111111111111111111111111111",
          spanId: "2222222222222222",
          tenantId: "tenant-alpha",
          tenantTier: "enterprise",
          actor: null,
          deadlineSignal: new AbortController().signal,
          deadlineAtMonotonicMs: env.clock.monotonicMs() + 5000,
          idempotencyKey: null,
          activeTransaction: null,
          isPublicRoute: false,
          recentWrites: new Map(),
          fencingTokens: new Map(),
        },
        () => {
          const outer = env.runtime.container.resolve(reqToken);
          const inner = env.runtime.ambientContext.withSpan("3333333333333333", () =>
            env.runtime.container.resolve(reqToken),
          );
          assert.equal(outer.instanceId, inner.instanceId);
          assert.equal(createdCount, 1);
        },
      );

      // Unauthenticated stream call fails closed through ControllerExecutionPipeline.executeStream
      const unauthEvents: unknown[] = [];
      for await (const evt of env.transport.dispatchStream({
        protocol: "sse",
        method: "GET",
        path: "/v1/payouts/acc-1/stream",
        headers: {},
        query: {},
        params: { accountId: "acc-1" },
        body: undefined,
        rawBodyBytes: 0,
        remoteIp: "127.0.0.1",
        signal: new AbortController().signal,
      })) {
        unauthEvents.push(evt);
      }
      assert.equal(unauthEvents.length, 1);
      assert.equal(asRecord(unauthEvents[0])["status"], 401);

      // Authenticated stream call succeeds with valid PQC token
      const nowSec = Math.floor(env.clock.nowMs() / 1000);
      const tokRes = await env.runtime.tokenCodec.issue({
        sub: "reader-1",
        tenantId: "tenant-alpha",
        scopes: ["payouts:read"],
        roles: ["viewer"],
        iat: nowSec,
        exp: nowSec + 600,
      });
      assert.equal(tokRes.ok, true);

      const authEvents: unknown[] = [];
      for await (const evt of env.transport.dispatchStream({
        protocol: "sse",
        method: "GET",
        path: "/v1/payouts/acc-1/stream",
        headers: { authorization: `Bearer ${tokRes.value.token}` },
        query: {},
        params: { accountId: "acc-1" },
        body: undefined,
        rawBodyBytes: 0,
        remoteIp: "127.0.0.1",
        signal: new AbortController().signal,
      })) {
        authEvents.push(evt);
      }
      assert.deepEqual(authEvents, [{ accountId: "acc-1", seq: 1 }]);
    } finally {
      await env.runtime.stop();
    }
  });
});
