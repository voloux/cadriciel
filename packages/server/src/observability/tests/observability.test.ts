import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { InMemoryPqcCryptoAdapter } from "../../../dist/crypto/index.js";
import { DeterministicClock, DeterministicIdGenerator } from "../../../dist/domain/index.js";
import { AmbientContextStore } from "../../../dist/execution-context/index.js";
import {
  AuditLedger,
  BoundaryInstrumentor,
  InMemoryTelemetryAdapter,
  OtlpTelemetryAdapter,
  SchemaRedactor,
} from "../../../dist/observability/index.js";
import { err, ok, validationFault } from "../../../dist/result-pipeline/index.js";
import { schema } from "../../../dist/schema-engine/index.js";

import type { ExecutionContextFrame } from "../../../dist/execution-context/index.js";
import type { SpanRecord, TelemetryPort } from "../../../dist/observability/index.js";
import type { AuditEntryRecord, TransactionHandle } from "../../../dist/ports/index.js";

function createFrame(overrides?: Partial<ExecutionContextFrame>): ExecutionContextFrame {
  return {
    correlationId: "corr-obs-1",
    traceId: "4bf92f3577b34da6a3ce929d0e0e4736",
    spanId: "00f067aa0ba902b7",
    tenantId: "tenant-obs",
    tenantTier: "pro",
    actor: {
      subjectId: "user-1",
      scopes: ["read"],
      roles: ["member"],
      authMethod: "ml-dsa-jwt",
      attributes: {},
    },
    deadlineSignal: new AbortController().signal,
    deadlineAtMonotonicMs: 60_000,
    idempotencyKey: null,
    activeTransaction: null,
    isPublicRoute: false,
    recentWrites: new Map(),
    fencingTokens: new Map(),
    ...overrides,
  };
}

function makeSpan(overrides?: Partial<SpanRecord>): SpanRecord {
  return {
    traceId: "4bf92f3577b34da6a3ce929d0e0e4736",
    spanId: "00f067aa0ba902b7",
    name: "service.test",
    layer: "service",
    operation: "test",
    startMonotonicMs: 100,
    durationMs: 12,
    status: "ok",
    attributes: {},
    ...overrides,
  };
}

void describe("Observability", () => {
  void describe("SchemaRedactor", () => {
    void it("redacts schema annotations (.pii/.secret/.encrypted), union variants, snake_case heuristics, exotic JS types, circular refs, maxDepth, and __proto__", () => {
      const userSchema = schema.object({
        email: schema.string().pii(),
        apiSecret: schema.string().secret(),
        ssnCipher: schema.string().encrypted(),
        note: schema.string(),
      });
      const unionSchema = schema.union([
        schema.object({ kind: schema.literal("card"), pan: schema.string().pii() }),
        schema.object({ kind: schema.literal("key"), token: schema.string().secret() }),
      ]);

      const redactedUser = SchemaRedactor.redactBySchema(
        {
          email: "alice@example.com",
          apiSecret: "top-secret",
          ssnCipher: "enc-bytes",
          note: "hello",
        },
        userSchema,
      );
      assert.deepEqual(redactedUser, {
        email: "[REDACTED:PII]",
        apiSecret: "[REDACTED:SECRET]",
        ssnCipher: "[REDACTED:SECRET]",
        note: "hello",
      });

      assert.deepEqual(SchemaRedactor.redactBySchema({ kind: "card", pan: "4111" }, unionSchema), {
        kind: "card",
        pan: "[REDACTED:PII]",
      });
      assert.deepEqual(SchemaRedactor.redactBySchema({ kind: "key", token: "tok" }, unionSchema), {
        kind: "key",
        token: "[REDACTED:SECRET]",
      });

      // Circular ref, maxDepth, binary, Error, Map, Set, Date, snake_case keys, __proto__
      const circular: Record<string, unknown> = {
        api_key: "plain-key",
        access_token: "plain-tok",
        rawBuf: Buffer.from("secret-bytes"),
        rawU8: new Uint8Array([1, 2, 3]),
        when: new Date("2026-01-02T03:04:05.000Z"),
        errObj: new Error("Failed for bob@example.com"),
        bag: new Map<string, unknown>([
          ["password", "hunter2"],
          ["safe", "ok"],
        ]),
        tags: new Set(["alice@example.com", "clean"]),
        deep: { a: { b: { c: "too-deep" } } },
      };
      circular["self"] = circular;

      const parsedWithProto: unknown = JSON.parse('{"__proto__":{"polluted":true},"ok":"yes"}');
      const redactedProto = SchemaRedactor.redactBySchema(parsedWithProto);
      assert.deepEqual(redactedProto, { ok: "yes" });
      assert.equal(Object.hasOwn(redactedProto, "__proto__"), false);

      const redactedComplex = SchemaRedactor.redactBySchema(circular, undefined, { maxDepth: 3 });
      assert.equal(typeof redactedComplex, "object");
      assert.notEqual(redactedComplex, null);
      if (typeof redactedComplex === "object" && redactedComplex !== null) {
        assert.equal(Reflect.get(redactedComplex, "api_key"), "[REDACTED:SECRET]");
        assert.equal(Reflect.get(redactedComplex, "access_token"), "[REDACTED:SECRET]");
        assert.equal(Reflect.get(redactedComplex, "rawBuf"), "[REDACTED:BINARY]");
        assert.equal(Reflect.get(redactedComplex, "rawU8"), "[REDACTED:BINARY]");
        assert.equal(Reflect.get(redactedComplex, "when"), "2026-01-02T03:04:05.000Z");
        assert.equal(Reflect.get(redactedComplex, "self"), "[Circular]");
        assert.deepEqual(Reflect.get(redactedComplex, "bag"), [
          ["password", "[REDACTED:SECRET]"],
          ["safe", "ok"],
        ]);
        assert.deepEqual(Reflect.get(redactedComplex, "tags"), ["[REDACTED:PII]", "clean"]);
        const errOut: unknown = Reflect.get(redactedComplex, "errObj");
        assert.equal(typeof errOut, "object");
        if (typeof errOut === "object" && errOut !== null) {
          assert.equal(Reflect.get(errOut, "message"), "Failed for [REDACTED:PII]");
        }
        const deepOut: unknown = Reflect.get(redactedComplex, "deep");
        assert.deepEqual(deepOut, { a: { b: "[MaxDepth]" } });
      }
    });

    void it("applies Luhn check to PANs without falsely redacting Unix ms timestamps and catches opaque tokens, Basic auth, spaced IBAN, whsec_, and GitHub tokens", () => {
      // 13-digit Unix ms timestamp fails Luhn -> MUST NOT be redacted
      const tsMsg = "createdAt=1700000000000 card=4532-0151-1283-0366";
      assert.equal(
        SchemaRedactor.redactFreeformString(tsMsg),
        "createdAt=1700000000000 card=[REDACTED:PII]",
      );

      const secrets = [
        "tok=vopq_AbCdEfGh12345678",
        "auth=Basic dXNlcjpwYXNzd29yZA==",
        "prose=Basic tutorial",
        "iban=DE89 3704 0044 0532 0130 00",
        "wh=whsec_1234567890abcdef",
        "gh=ghp_1234567890abcdef",
      ].join(" ");
      const redacted = SchemaRedactor.redactFreeformString(secrets);
      assert.equal(redacted.includes("tok=[REDACTED:SECRET]"), true);
      assert.equal(redacted.includes("auth=Basic [REDACTED:SECRET]"), true);
      assert.equal(redacted.includes("prose=Basic tutorial"), true);
      assert.equal(redacted.includes("iban=[REDACTED:PII]"), true);
      assert.equal(redacted.includes("wh=[REDACTED:SECRET]"), true);
      assert.equal(redacted.includes("gh=[REDACTED:SECRET]"), true);
    });
  });

  void describe("OtlpTelemetryAdapter & InMemoryTelemetryAdapter", () => {
    void it("redacts span attributes/exceptions, strips normalized unbounded metric labels, and caps label value length", () => {
      const mem = new InMemoryTelemetryAdapter({
        unboundedLabels: ["custom_HighCard"],
        maxLabelValueLength: 10,
      });
      mem.recordSpan(
        makeSpan({
          attributes: { api_key: "sk-123", note: "email alice@example.com" },
          exceptionMessage: "failed with vopq_1234567890abcdef",
          exceptionStack: "Error: whsec_1234567890abcdef\n at handler",
        }),
      );
      const span = mem.getSpans()[0];
      assert.equal(span?.attributes["api_key"], "[REDACTED:SECRET]");
      assert.equal(span.attributes["note"], "email [REDACTED:PII]");
      assert.equal(span.exceptionMessage, "failed with [REDACTED:SECRET]");
      assert.equal(span.exceptionStack?.includes("[REDACTED:SECRET]"), true);

      mem.recordHistogram("http.latency", 42, {
        user_id: "u1",
        "CORRELATION-ID": "c1",
        customHighCard: "x",
        route: "/very/long/route/path",
      });
      const metric = mem.getMetrics()[0];
      assert.deepEqual(metric?.labels, { route: "/very/long" });
    });

    void it("samples deterministically by traceId (0, 0.7, 1, NaN), retries 503 with backoff, honors response.ok & headers, auto-flushes, and drains on dispose", async () => {
      // Deterministic sampling checks: 0, 1, NaN, and 0.7
      const zeroAdapter = new OtlpTelemetryAdapter({ endpoint: "memory://otlp", sampleRate: 0 });
      zeroAdapter.recordSpan(
        makeSpan({ traceId: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", status: "ok" }),
      );
      zeroAdapter.recordSpan(
        makeSpan({ traceId: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", status: "error" }),
      );
      assert.equal(zeroAdapter.getSpans().length, 1);
      assert.equal(zeroAdapter.getSpans()[0]?.status, "error");

      const oneAdapter = new OtlpTelemetryAdapter({ endpoint: "memory://otlp", sampleRate: 1 });
      const nanAdapter = new OtlpTelemetryAdapter({
        endpoint: "memory://otlp",
        sampleRate: Number.NaN,
      });
      assert.equal(nanAdapter.sampleRate, 1);
      oneAdapter.recordSpan(makeSpan({ traceId: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" }));
      nanAdapter.recordSpan(makeSpan({ traceId: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" }));
      assert.equal(oneAdapter.getSpans().length, 1);
      assert.equal(nanAdapter.getSpans().length, 1);

      const sampleA = new OtlpTelemetryAdapter({ endpoint: "memory://otlp", sampleRate: 0.7 });
      const sampleB = new OtlpTelemetryAdapter({ endpoint: "memory://otlp", sampleRate: 0.7 });
      for (let i = 0; i < 40; i += 1) {
        const traceId = i.toString(16).padStart(32, "0");
        sampleA.recordSpan(makeSpan({ traceId }));
        sampleB.recordSpan(makeSpan({ traceId }));
      }
      assert.deepEqual(
        sampleA.getSpans().map((s) => s.traceId),
        sampleB.getSpans().map((s) => s.traceId),
      );
      assert.ok(sampleA.getSpans().length > 15 && sampleA.getSpans().length < 39);

      // HTTP retry with backoff, custom headers, response.ok enforcement, auto-flush, and dispose drain
      let attempts = 0;
      const receivedBatches: number[] = [];
      let seenAuthHeader = "";
      let seenContentType = "";
      const exportErrors: unknown[] = [];

      const otlp = new OtlpTelemetryAdapter({
        endpoint: "https://otlp.test/v1/telemetry",
        sampleRate: 1,
        maxBatchSize: 2,
        maxRetries: 2,
        retryBaseDelayMs: 5,
        headers: { Authorization: "Bearer otlp-key" },
        onExportError: (e) => {
          exportErrors.push(e);
        },
        fetchImpl: async (_input, init) => {
          attempts += 1;
          const headers = new Headers(init?.headers);
          seenAuthHeader = headers.get("authorization") ?? "";
          seenContentType = headers.get("content-type") ?? "";
          await Promise.resolve();
          if (attempts === 1) {
            return new Response("busy", { status: 503, statusText: "Service Unavailable" });
          }
          const rawBody = typeof init?.body === "string" ? init.body : "{}";
          const parsed: unknown = JSON.parse(rawBody);
          if (typeof parsed === "object" && parsed !== null) {
            const spans: unknown = Reflect.get(parsed, "spans");
            if (Array.isArray(spans)) {
              receivedBatches.push(spans.length);
            }
          }
          return new Response("ok", { status: 200 });
        },
      });

      // Adding 2 spans triggers auto-flush (first attempt 503, second attempt 200).
      otlp.recordSpan(makeSpan({ spanId: "0000000000000001" }));
      otlp.recordSpan(makeSpan({ spanId: "0000000000000002" }));
      // Adding 1 more span drained on dispose().
      otlp.recordSpan(makeSpan({ spanId: "0000000000000003" }));
      await otlp.dispose();

      assert.equal(attempts, 3);
      assert.deepEqual(receivedBatches, [2, 1]);
      assert.equal(seenAuthHeader, "Bearer otlp-key");
      assert.equal(seenContentType, "application/json");
      assert.equal(exportErrors.length, 0);

      // Non-retryable 400 reports error on first attempt without retrying.
      let badReqAttempts = 0;
      const badReqErrors: unknown[] = [];
      const failingOtlp = new OtlpTelemetryAdapter({
        endpoint: "https://otlp.test/v1/telemetry",
        sampleRate: 1,
        maxRetries: 3,
        retryBaseDelayMs: 5,
        onExportError: (e) => {
          badReqErrors.push(e);
        },
        fetchImpl: async () => {
          badReqAttempts += 1;
          await Promise.resolve();
          return new Response("bad", { status: 400, statusText: "Bad Request" });
        },
      });
      failingOtlp.recordSpan(makeSpan());
      await failingOtlp.flush();
      assert.equal(badReqAttempts, 1);
      assert.equal(badReqErrors.length, 1);
    });
  });

  void describe("AuditLedger", () => {
    void it("serializes concurrent record() calls, preserves chain across rolled-back tx, rejects signature-stripped entries, and handles canonical/BigInt/circular payloads and persistRecord", async () => {
      const clock = new DeterministicClock();
      const ids = new DeterministicIdGenerator();
      const ambient = new AmbientContextStore();
      const crypto = new InMemoryPqcCryptoAdapter();
      const persisted: AuditEntryRecord[] = [];

      const ledger = new AuditLedger({
        clock,
        ids,
        ambientContext: ambient,
        crypto,
        signProfile: "auditSigning",
        initialLastRecordHash: "ANCHOR_0",
        persistRecord: (rec) => {
          persisted.push(rec);
        },
      });

      // Concurrent Promise.all record() calls produce a valid linked & signed chain.
      await ambient.run(createFrame(), async () => {
        const results = await Promise.all([
          ledger.record({
            action: "create",
            entityType: "order",
            entityId: "1",
            after: { b: 2, a: 1 },
          }),
          ledger.record({
            action: "create",
            entityType: "order",
            entityId: "2",
            after: { a: 1, b: 2 },
          }),
          ledger.record({
            action: "create",
            entityType: "order",
            entityId: "3",
            after: { amount: 42n },
          }),
        ]);
        for (const r of results) {
          assert.equal(r.ok, true);
        }
        // Canonical key ordering: { b: 2, a: 1 } and { a: 1, b: 2 } yield identical afterHash.
        if (results[0].ok && results[1].ok) {
          assert.equal(results[0].value.afterHash, results[1].value.afterHash);
        }
      });

      assert.equal(persisted.length, 3);
      assert.equal(persisted[0]?.previousRecordHash, "ANCHOR_0");

      // Rolled-back transaction stages record without running commit hook and must NOT corrupt #lastRecordHash.
      const rolledBackTx: TransactionHandle = {
        id: "tx-rollback",
        isolation: "serializable",
        depth: 1,
        onCommit: () => undefined,
        onRollback: () => undefined,
        stageOutboxMessage: () => undefined,
        stageAuditRecord: () => undefined,
        getStagedOutboxMessages: () => [],
        getStagedAuditRecords: () => [],
      };
      await ambient.run(createFrame({ activeTransaction: rolledBackTx }), async () => {
        const staged = await ledger.record({
          action: "delete",
          entityType: "order",
          entityId: "rolled-back",
        });
        assert.equal(staged.ok, true);
      });
      assert.equal(ledger.getRecords().length, 3);

      // Circular payload handled safely without throwing; chain stays intact.
      const circPayload: Record<string, unknown> = { label: "loop" };
      circPayload["self"] = circPayload;
      await ambient.run(createFrame(), async () => {
        const circRes = await ledger.record({
          action: "update",
          entityType: "order",
          entityId: "4",
          after: circPayload,
        });
        assert.equal(circRes.ok, true);
      });

      const validChain = await ledger.verifyChain();
      assert.equal(validChain.ok, true);
      assert.equal(validChain.value, true);

      // Stripping signature from an entry must fail verifyChain().
      const records = ledger.getRecords();
      const first = records[0];
      assert.ok(first !== undefined);
      const { signature: _stripped, ...unsignedFirst } = first;
      const strippedCheck = await ledger.verifyChain([unsignedFirst, ...records.slice(1)]);
      assert.equal(strippedCheck.ok, true);
      assert.equal(strippedCheck.value, false);

      crypto.dispose();
    });
  });

  void describe("BoundaryInstrumentor", () => {
    void it("records duration histogram on normal and thrown paths, isolates telemetry errors, protects core attributes, and enforces allowedTenantTiers", async () => {
      const clock = new DeterministicClock(1_700_000_000_000, 100);
      const ambient = new AmbientContextStore();
      const mem = new InMemoryTelemetryAdapter();

      const instrumentor = new BoundaryInstrumentor({
        telemetry: mem,
        ambientContext: ambient,
        clock,
        allowedTenantTiers: ["free", "Enterprise"],
      });

      // Normal ok path: protects core attributes & normalizes unrecognized tier to "other".
      const okRes = await ambient.run(createFrame({ tenantTier: "unlisted-tier-123" }), async () =>
        instrumentor.traceResult(
          {
            layer: "service",
            operation: "createOrder",
            attributes: {
              layer: "spoofed",
              operation: "spoofed",
              tenantTier: "spoofed",
              custom: "ok",
            },
          },
          () => {
            clock.advanceBy(15);
            return ok({ id: "ord-1" });
          },
        ),
      );
      assert.equal(okRes.ok, true);

      // Returned err path with case-insensitive allowed tier ("enterprise" -> "Enterprise").
      const errRes = await ambient.run(createFrame({ tenantTier: "enterprise" }), async () =>
        instrumentor.traceResult({ layer: "service", operation: "validateOrder" }, () => {
          clock.advanceBy(5);
          return err(validationFault([], "bad"));
        }),
      );
      assert.equal(errRes.ok, false);

      // Thrown exception path still records span, duration histogram, and error counter.
      await assert.rejects(
        async () =>
          ambient.run(createFrame({ tenantTier: "free" }), async () =>
            instrumentor.traceResult({ layer: "service", operation: "explode" }, () => {
              clock.advanceBy(7);
              throw new Error("boom alice@example.com");
            }),
          ),
        /boom alice@example\.com/,
      );

      const spans = mem.getSpans();
      assert.equal(spans.length, 3);
      assert.equal(spans[0]?.attributes["layer"], "service");
      assert.equal(spans[0].attributes["operation"], "createOrder");
      assert.equal(spans[0].attributes["tenantTier"], "other");
      assert.equal(spans[0].attributes["custom"], "ok");
      assert.equal(spans[1]?.attributes["tenantTier"], "Enterprise");
      assert.equal(spans[2]?.status, "error");
      assert.equal(spans[2].exceptionMessage, "boom [REDACTED:PII]");

      const histograms = mem
        .getMetrics()
        .filter((m) => m.kind === "histogram" && m.name === "platform.boundary.duration_ms");
      assert.equal(histograms.length, 3);
      assert.deepEqual(
        histograms.map((h) => h.value),
        [15, 5, 7],
      );

      const errorCounters = mem
        .getMetrics()
        .filter((m) => m.kind === "counter" && m.name === "platform.boundary.errors_total");
      assert.equal(errorCounters.length, 2);

      // Telemetry port exceptions are isolated and routed to onTelemetryError.
      const telemetryFailures: unknown[] = [];
      const brokenTelemetry: TelemetryPort = {
        name: "broken",
        recordSpan: () => {
          throw new Error("span sink down");
        },
        recordHistogram: () => {
          throw new Error("metric sink down");
        },
        incrementCounter: () => {
          throw new Error("counter sink down");
        },
        log: () => undefined,
        flush: async () => {
          await Promise.resolve();
        },
        dispose: async () => {
          await Promise.resolve();
        },
      };
      const isolated = new BoundaryInstrumentor({
        telemetry: brokenTelemetry,
        ambientContext: ambient,
        clock,
        onTelemetryError: (e) => {
          telemetryFailures.push(e);
        },
      });
      const res = await isolated.traceResult({ layer: "service", operation: "safe" }, () => ok(42));
      assert.equal(res.ok, true);
      assert.equal(res.value, 42);
      assert.equal(telemetryFailures.length, 2);
    });
  });
});
