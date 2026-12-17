import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  AmbientContextStore,
  AuditLedger,
  BoundaryInstrumentor,
  createToken,
  DeterministicClock,
  DeterministicIdGenerator,
  DiContainer,
  InMemoryPqcCryptoAdapter,
  InMemoryTelemetryAdapter,
  ok,
  schema,
  SchemaRedactor,
  TraceContextPropagator,
} from "../dist/index.js";

function asRecord(value: unknown): Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? { ...value } : {};
}

void describe("Ambient Context, DI Graph, Redaction, and Tamper-Evident Audit (Sections 3.4–3.6)", () => {
  void it("propagates Ambient Execution Context across async boundaries and fails closed on missing tenantId", async () => {
    const store = new AmbientContextStore();
    const missing = store.requireTenantId();
    assert.equal(missing.ok, false);
    assert.equal(missing.error.code, "MISSING_TENANT_CONTEXT");

    const inbound = TraceContextPropagator.parseInbound(
      {
        traceparent: "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01",
        "x-correlation-id": "corr-123",
        "x-tenant-id": "tenant-acme",
        "grpc-timeout": "1500m",
      },
      5000,
    );
    assert.equal(inbound.traceId, "4bf92f3577b34da6a3ce929d0e0e4736");
    assert.equal(inbound.timeoutMs, 1500);

    const frame = {
      correlationId: inbound.correlationId,
      traceId: inbound.traceId,
      spanId: inbound.spanId,
      tenantId: inbound.tenantId,
      tenantTier: "enterprise",
      actor: null,
      deadlineSignal: new AbortController().signal,
      deadlineAtMonotonicMs: 99_999,
      idempotencyKey: null,
      activeTransaction: null,
      isPublicRoute: false,
      recentWrites: new Map<string, number>(),
      fencingTokens: new Map<string, number>(),
    };

    const resolvedTenant = await store.run(frame, async () => {
      await Promise.resolve();
      const outbound = TraceContextPropagator.serialize(frame, 99_000);
      assert.ok(outbound.traceparent.startsWith(`00-${inbound.traceId}-`));
      assert.equal(outbound["x-tenant-id"], "tenant-acme");
      return store.requireTenantId();
    });

    assert.equal(resolvedTenant.ok, true);
    assert.equal(resolvedTenant.value, "tenant-acme");
  });

  void it("validates DI DAG (missing deps, cycles, captive scopes) and disposes in reverse topological order", async () => {
    const ambient = new AmbientContextStore();

    const badContainer = new DiContainer(ambient);
    const reqToken = createToken<string>("reqScoped");
    const singletonToken = createToken<string>("singleton");
    const missingToken = createToken<string>("missing");
    badContainer.register({ token: reqToken, lifecycle: "requestScoped", factory: () => "req" });
    badContainer.register({
      token: singletonToken,
      lifecycle: "singleton",
      dependencies: [reqToken, missingToken],
      factory: () => "bad",
    });
    const badRes = badContainer.validateGraph();
    assert.equal(badRes.valid, false);
    assert.ok(badRes.errors.some((e) => e.includes("Missing dependency")));
    assert.ok(badRes.errors.some((e) => e.includes("Invalid lifecycle capture")));

    const cycleContainer = new DiContainer(ambient);
    const tokA = createToken<string>("A");
    const tokB = createToken<string>("B");
    cycleContainer.register({
      token: tokA,
      lifecycle: "singleton",
      dependencies: [tokB],
      factory: () => "a",
    });
    cycleContainer.register({
      token: tokB,
      lifecycle: "singleton",
      dependencies: [tokA],
      factory: () => "b",
    });
    const cycleRes = cycleContainer.validateGraph();
    assert.equal(cycleRes.valid, false);
    assert.ok(cycleRes.errors.some((e) => e.includes("Circular dependency")));

    const goodContainer = new DiContainer(ambient);
    const disposed: string[] = [];
    const dbTok = createToken<string>("db");
    const repoTok = createToken<string>("repo");
    const svcTok = createToken<string>("svc");
    goodContainer.register({
      token: dbTok,
      lifecycle: "singleton",
      factory: () => "db",
      dispose: () => {
        disposed.push("db");
      },
    });
    goodContainer.register({
      token: repoTok,
      lifecycle: "singleton",
      dependencies: [dbTok],
      factory: (r) => `${r(dbTok)}:repo`,
      dispose: () => {
        disposed.push("repo");
      },
    });
    goodContainer.register({
      token: svcTok,
      lifecycle: "singleton",
      dependencies: [repoTok],
      factory: (r) => `${r(repoTok)}:svc`,
      dispose: () => {
        disposed.push("svc");
      },
    });
    goodContainer.freeze();
    assert.equal(goodContainer.resolve(svcTok), "db:repo:svc");
    await goodContainer.dispose();
    assert.deepEqual(disposed, ["svc", "repo", "db"]);
  });

  void it("redacts PII/secrets deterministically, bounds metric cardinality, and verifies SLH-DSA audit chains", async () => {
    const telemetry = new InMemoryTelemetryAdapter();
    const ambient = new AmbientContextStore();
    const clock = new DeterministicClock();
    const ids = new DeterministicIdGenerator();
    const crypto = new InMemoryPqcCryptoAdapter();

    const profileSchema = schema.object({
      email: schema.string().email().pii(),
      webhookSecret: schema.string().secret(),
      tier: schema.string(),
    });
    const redacted = asRecord(
      SchemaRedactor.redactBySchema(
        { email: "ceo@acme.test", webhookSecret: "whsec_1234567890abcdef", tier: "gold" },
        profileSchema,
      ),
    );
    assert.equal(redacted["email"], "[REDACTED:PII]");
    assert.equal(redacted["webhookSecret"], "[REDACTED:SECRET]");
    assert.equal(redacted["tier"], "gold");

    telemetry.incrementCounter("requests_total", 1, {
      layer: "controller",
      userId: "raw-unbounded-user-id-999",
      tenantTier: "enterprise",
    });
    const metric = telemetry.getMetrics()[0];
    assert.ok(metric !== undefined);
    assert.equal("userId" in metric.labels, false);
    assert.equal(metric.labels["tenantTier"], "enterprise");

    const instrumentor = new BoundaryInstrumentor({ telemetry, ambientContext: ambient, clock });
    await instrumentor.traceResult({ layer: "service", operation: "createPayout" }, async () => {
      await Promise.resolve();
      clock.advanceBy(2);
      return ok("done");
    });
    assert.equal(telemetry.getSpans().length, 1);

    const ledger = new AuditLedger({
      clock,
      ids,
      ambientContext: ambient,
      crypto,
      signProfile: "auditSigning",
    });
    const r1 = await ledger.record({
      action: "payout.created",
      entityType: "Payout",
      entityId: "pay-1",
      after: { amountCents: 1000 },
    });
    const r2 = await ledger.record({
      action: "payout.settled",
      entityType: "Payout",
      entityId: "pay-1",
      before: { status: "pending" },
      after: { status: "settled" },
    });
    assert.equal(r1.ok, true);
    assert.equal(r2.ok, true);

    const validChain = await ledger.verifyChain();
    assert.equal(validChain.ok, true);
    assert.equal(validChain.value, true);

    const tampered = ledger
      .getRecords()
      .map((entry, idx) => (idx === 0 ? { ...entry, entityId: "tampered-id" } : entry));
    const tamperedChain = await ledger.verifyChain(tampered);
    assert.equal(tamperedChain.ok, true);
    assert.equal(tamperedChain.value, false);
  });
});
