import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  AsyncApiGenerator,
  ContractDiffAnalyzer,
  JsonSchemaGenerator,
  OpenApiGenerator,
  ProtobufGenerator,
  schema,
  SchemaNodeEngine,
} from "../../../dist/schema-engine/index.js";

import type { ContractIrEntry, SchemaIrNode } from "../../../dist/schema-engine/index.js";

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

void describe("schema-engine", () => {
  void describe("core validation, stripping, passthrough, and prototype pollution defense", () => {
    void it("validates core types, strips unknown keys, and enforces audited passthrough", () => {
      const userSchema = schema.object({
        id: schema.uuid(),
        email: schema.string().trim().email(),
        age: schema.int().min(0).max(150),
        active: schema.boolean(),
        role: schema.enum(["admin", "member"]),
        kind: schema.literal("user"),
        nickname: schema.string().optional(),
        bio: schema.string().nullable(),
      });

      const validRes = userSchema.parse({
        id: "01947100-0000-7000-8000-000000000001",
        email: "  alice.smith+tag@example.com  ",
        age: 34,
        active: true,
        role: "admin",
        kind: "user",
        bio: null,
        injectedExtra: "drop-me",
      });
      assert.equal(validRes.ok, true);
      assert.deepEqual(validRes.value, {
        id: "01947100-0000-7000-8000-000000000001",
        email: "alice.smith+tag@example.com",
        age: 34,
        active: true,
        role: "admin",
        kind: "user",
        bio: null,
      });
      assert.equal("injectedExtra" in validRes.value, false);

      assert.throws(() => schema.object({ id: schema.string() }).passthrough("   "), TypeError);

      const passthroughSchema = schema
        .object({ id: schema.string() })
        .passthrough("Webhook payload carries third-party extension fields");
      const ptRes = passthroughSchema.parse({ id: "evt_1", extFlag: true, nested: { a: 1 } });
      assert.equal(ptRes.ok, true);
      assert.equal(ptRes.value.id, "evt_1");
      assert.equal(Reflect.get(ptRes.value, "extFlag"), true);
    });

    void it("defends against prototype pollution across object, passthrough, record, and toIr", () => {
      const maliciousPayload: unknown = JSON.parse(
        '{"name":"ok","__proto__":{"polluted":true},"constructor":{"bad":1},"prototype":{"bad":2},"toString":"own-val"}',
      );

      const strictObj = schema.object({ name: schema.string() });
      const strictRes = strictObj.parse(maliciousPayload);
      assert.equal(strictRes.ok, true);
      assert.deepEqual(Object.keys(strictRes.value), ["name"]);
      assert.equal(Reflect.get({}, "polluted"), undefined);

      const ptObj = strictObj.passthrough("Audited third-party payload");
      const ptRes = ptObj.parse(maliciousPayload);
      assert.equal(ptRes.ok, true);
      assert.equal(Object.hasOwn(ptRes.value, "__proto__"), false);
      assert.equal(Object.hasOwn(ptRes.value, "constructor"), false);
      assert.equal(Object.hasOwn(ptRes.value, "prototype"), false);
      assert.equal(Reflect.get(ptRes.value, "toString"), "own-val");
      assert.equal(Object.getPrototypeOf(ptRes.value), Object.prototype);

      // Missing prototype-named field in input must not pick up Object.prototype.toString
      const protoKeySchema = schema.object({ toString: schema.string() });
      const missingRes = protoKeySchema.parse({});
      assert.equal(missingRes.ok, false);
      assert.equal(missingRes.error[0]?.code, "required");

      // Record drops dangerous keys and preserves safe keys
      const recSchema = schema.record(schema.string());
      const recRes = recSchema.parse(
        JSON.parse('{"safe":"yes","__proto__":"no","constructor":"no","prototype":"no"}'),
      );
      assert.equal(recRes.ok, true);
      assert.deepEqual(Object.keys(recRes.value), ["safe"]);
      assert.equal(Object.getPrototypeOf(recRes.value), Object.prototype);

      // Explicit __proto__ key in object shape and toIr defines own property without mutating prototype
      const dangerousShape: Record<string, ReturnType<typeof schema.string>> = {};
      Object.defineProperty(dangerousShape, "__proto__", {
        value: schema.string(),
        enumerable: true,
        writable: true,
        configurable: true,
      });
      const dangerousObj = schema.object(dangerousShape);
      const dangerousParsed = dangerousObj.parse(JSON.parse('{"__proto__":"literal"}'));
      assert.equal(dangerousParsed.ok, true);
      assert.equal(Object.getPrototypeOf(dangerousParsed.value), Object.prototype);
      assert.equal(Object.hasOwn(dangerousParsed.value, "__proto__"), true);

      const ir = SchemaNodeEngine.toIr(dangerousObj);
      assert.ok(ir.properties !== undefined);
      assert.equal(Object.getPrototypeOf(ir.properties), Object.prototype);
      assert.equal(Object.hasOwn(ir.properties, "__proto__"), true);
    });

    void it("rejects non-plain objects for object and record schemas", () => {
      const objSchema = schema.object({});
      const recSchema = schema.record(schema.string());
      const nonPlainValues: readonly unknown[] = [
        new Date(),
        new Map<string, string>(),
        new Set<string>(),
        /abc/,
        new Uint8Array([1, 2, 3]),
        ["a"],
      ];

      for (const candidate of nonPlainValues) {
        const objRes = objSchema.parse(candidate);
        assert.equal(objRes.ok, false);
        assert.equal(objRes.error[0]?.code, "invalid_type");

        const recRes = recSchema.parse(candidate);
        assert.equal(recRes.ok, false);
        assert.equal(recRes.error[0]?.code, "invalid_type");
      }

      // Null-prototype objects are accepted as plain objects
      const nullProto: Record<string, unknown> = { key: "value" };
      Object.setPrototypeOf(nullProto, null);
      const recOk = recSchema.parse(nullProto);
      assert.equal(recOk.ok, true);
      assert.equal(recOk.value["key"], "value");
    });
  });

  void describe("string, number, literal, bounds, defaults, refinements, and fluent metadata", () => {
    void it("preserves regex flags (i/m) and validates linear-time email and strict ISO-8601 dates", () => {
      const caseInsensitive = schema.string().pattern(/^hello$/i);
      assert.equal(caseInsensitive.parse("HeLLo").ok, true);
      assert.equal(caseInsensitive.parse("world").ok, false);

      const multiline = schema.string().pattern(/^line2$/m);
      assert.equal(multiline.parse("line1\nline2\nline3").ok, true);
      assert.equal(multiline.metadata.patternFlags, "m");

      // Email validation: valid ASCII + punycode, rejects malformed, linear-time on pathological input
      const emailSchema = schema.string().email();
      assert.equal(emailSchema.parse("user.name+1@sub.example.co").ok, true);
      assert.equal(emailSchema.parse("user@example.xn--p1ai").ok, true);
      assert.equal(emailSchema.parse("..bad@example.com").ok, false);
      assert.equal(emailSchema.parse("user@-example.com").ok, false);
      assert.equal(emailSchema.parse("user@localhost").ok, false);

      const pathological = `${"a".repeat(200)}@${"a-".repeat(120)}`;
      const t0 = performance.now();
      assert.equal(emailSchema.parse(pathological).ok, false);
      assert.ok(performance.now() - t0 < 20);

      // Strict ISO-8601 calendar dates
      const isoSchema = schema.isoDateTime();
      assert.equal(isoSchema.parse("2024-02-29T12:30:00Z").ok, true);
      assert.equal(isoSchema.parse("2026-02-31T12:30:00Z").ok, false);
      assert.equal(isoSchema.parse("2026-02-29T12:30:00Z").ok, false);
      assert.equal(isoSchema.parse("2026-04-31T00:00:00+02:00").ok, false);
      assert.equal(isoSchema.parse("2026-04-30T24:00:00Z").ok, false);
    });

    void it("enforces safe integer boundaries, literal(NaN), and rejects invalid min/max bounds", () => {
      const intSchema = schema.int();
      assert.equal(intSchema.parse(Number.MAX_SAFE_INTEGER).ok, true);
      assert.equal(intSchema.parse(Number.MIN_SAFE_INTEGER).ok, true);

      const hugeInt = intSchema.parse(1e25);
      assert.equal(hugeInt.ok, false);
      assert.equal(hugeInt.error[0]?.code, "invalid_integer");

      const unsafeInt = intSchema.parse(Number.MAX_SAFE_INTEGER + 1);
      assert.equal(unsafeInt.ok, false);
      assert.equal(unsafeInt.error[0]?.code, "invalid_integer");

      const nanLiteral = schema.literal(Number.NaN);
      assert.equal(nanLiteral.parse(Number.NaN).ok, true);
      assert.equal(nanLiteral.parse(0).ok, false);

      assert.throws(() => schema.number().min(Number.NaN), RangeError);
      assert.throws(() => schema.number().max(Number.NaN), RangeError);
      assert.throws(() => schema.number().min(10).max(5), RangeError);
      assert.throws(() => schema.string().min(-1), RangeError);
      assert.throws(() => schema.string().min(5).max(2), RangeError);
      assert.throws(() => schema.array(schema.string()).min(-1), RangeError);
      assert.throws(() => schema.array(schema.string()).min(3).max(1), RangeError);
    });

    void it("enforces depth limit, array too_big short-circuit, and record undefined omission", () => {
      const deepSchema = schema.object({
        a: schema.object({ b: schema.object({ c: schema.string() }) }),
      });
      const depthRes = deepSchema.parse({ a: { b: { c: "leaf" } } }, "$", { maxDepth: 2 });
      assert.equal(depthRes.ok, false);
      assert.equal(depthRes.error[0]?.code, "max_depth_exceeded");

      // Array too_big short-circuits BEFORE running element refinements
      let elementEvaluations = 0;
      const countedElement = schema.string().refine((val) => {
        elementEvaluations += 1;
        return val.length > 0;
      });
      const boundedArray = schema.array(countedElement).max(2);
      const tooBigRes = boundedArray.parse(["a", "b", "c", "d"]);
      assert.equal(tooBigRes.ok, false);
      assert.equal(tooBigRes.error[0]?.code, "too_big");
      assert.equal(elementEvaluations, 0);

      // Record omits keys whose value schema resolves to undefined and enforces maxRecordKeys
      const optionalValRecord = schema.record(schema.string().optional());
      const recRes = optionalValRecord.parse({ kept: "ok", omitted: undefined });
      assert.equal(recRes.ok, true);
      assert.deepEqual(recRes.value, { kept: "ok" });
      assert.equal(Object.hasOwn(recRes.value, "omitted"), false);

      const cappedRec = optionalValRecord.parse({ a: "1", b: "2", c: "3" }, "$", {
        maxRecordKeys: 2,
      });
      assert.equal(cappedRec.ok, false);
      assert.equal(cappedRec.error[0]?.code, "too_big");
    });

    void it("isolates .default() via deep cloning, validates defaults, runs .refine()/.trim(), and preserves fluent methods after .pii()/.secret()", () => {
      const seed = { tags: ["initial"] };
      const withDefault = schema.object({ tags: schema.array(schema.string()) }).default(seed);

      // Mutating original seed does not affect parsed defaults
      seed.tags.push("corrupted-seed");
      const first = withDefault.parse(undefined);
      assert.equal(first.ok, true);
      assert.deepEqual(first.value, { tags: ["initial"] });

      // Mutating returned default does not affect subsequent parses
      const mutableTags = [...first.value.tags];
      mutableTags.push("local-change");
      const second = withDefault.parse(undefined);
      assert.equal(second.ok, true);
      assert.deepEqual(second.value, { tags: ["initial"] });

      // Invalid default throws immediately at schema definition time
      assert.throws(() => schema.int().min(10).default(5), TypeError);

      // Trim runs before min/pattern/refine
      const trimmedRefined = schema
        .string()
        .trim()
        .min(3)
        .refine((v) => v.startsWith("vx_"), "Must start with vx_", "bad_prefix");
      const trimmedOk = trimmedRefined.parse("  vx_token  ");
      assert.equal(trimmedOk.ok, true);
      assert.equal(trimmedOk.value, "vx_token");

      const trimmedFail = trimmedRefined.parse("  abc  ");
      assert.equal(trimmedFail.ok, false);
      assert.equal(trimmedFail.error[0]?.code, "bad_prefix");

      // Fluent methods preserved after .pii() and .secret()
      const piiEmail = schema.string().pii().trim().min(6).email();
      assert.equal(piiEmail.metadata.pii, true);
      assert.equal(piiEmail.parse("  a@b.co  ").ok, true);

      const secretInt = schema.number().secret().int().min(1).max(10);
      assert.equal(secretInt.metadata.secret, true);
      assert.equal(secretInt.parse(5).ok, true);
      assert.equal(secretInt.parse(5.5).ok, false);

      const piiObj = schema.object({ id: schema.string() }).pii().passthrough("Legacy migration");
      assert.equal(piiObj.metadata.pii, true);
      assert.equal(piiObj.metadata.passthrough, true);

      const secretArr = schema.array(schema.string()).secret().min(1).max(2);
      assert.equal(secretArr.metadata.secret, true);
      assert.equal(secretArr.parse([]).ok, false);
    });
  });

  void describe("schema generators and ContractDiffAnalyzer", () => {
    void it("generates JSON Schema with title precedence, default, readOnly, nullable, and stripped server metadata", () => {
      const node = schema.named("InternalEntity", {
        id: schema.uuid().immutable().pii(),
        status: schema.enum(["draft", "published"]).default("draft"),
        deletedAt: schema.isoDateTime().nullable().optional(),
        token: schema.string().secret(),
      });

      const doc = JsonSchemaGenerator.generateDocument("PublicEntity", node);
      assert.equal(doc["$schema"], "https://json-schema.org/draft/2020-12/schema");
      assert.equal(doc["title"], "PublicEntity");
      assert.equal(doc["additionalProperties"], false);

      const props = doc["properties"];
      assert.ok(isRecord(props));
      const idProp = props["id"];
      assert.ok(isRecord(idProp));
      assert.equal(idProp["readOnly"], true);
      assert.equal("pii" in idProp, false);

      const statusProp = props["status"];
      assert.ok(isRecord(statusProp));
      assert.equal(statusProp["default"], "draft");

      const deletedAtProp = props["deletedAt"];
      assert.ok(isRecord(deletedAtProp));
      assert.deepEqual(deletedAtProp["anyOf"], [
        { type: "string", format: "date-time" },
        { type: "null" },
      ]);

      const tokenProp = props["token"];
      assert.ok(isRecord(tokenProp));
      assert.equal("secret" in tokenProp, false);
    });

    void it("generates OpenAPI 3.1 paths, query/path params, SSE streams, and RFC 9457 Problem Details", () => {
      const contracts: readonly ContractIrEntry[] = [
        {
          name: "getOrder",
          protocol: "http",
          method: "GET",
          path: "/v1/orders/:orderId",
          version: "1.0.0",
          input: SchemaNodeEngine.toIr(
            schema.object({
              orderId: schema.uuid().describe("Order identifier"),
              includeItems: schema.boolean().optional(),
            }),
          ),
          output: SchemaNodeEngine.toIr(schema.object({ totalCents: schema.int() })),
          errors: ["ORDER_NOT_FOUND"],
        },
        {
          name: "streamOrderEvents",
          protocol: "sse",
          path: "/v1/orders/:orderId/events",
          version: "1.0.0",
          input: SchemaNodeEngine.toIr(schema.object({ orderId: schema.uuid() })),
          output: SchemaNodeEngine.toIr(schema.object({ seq: schema.int() })),
          errors: [],
        },
      ];

      const spec = OpenApiGenerator.generate({ title: "Orders API", version: "1.0.0", contracts });
      assert.equal(spec["openapi"], "3.1.0");
      const paths = spec["paths"];
      assert.ok(isRecord(paths));

      const orderPath = paths["/v1/orders/{orderId}"];
      assert.ok(isRecord(orderPath));
      const getOp = orderPath["get"];
      assert.ok(isRecord(getOp));
      assert.equal("requestBody" in getOp, false);
      const params = getOp["parameters"];
      assert.ok(Array.isArray(params));
      assert.equal(params.length, 2);
      assert.equal(Reflect.get(params[0], "in"), "path");
      assert.equal(Reflect.get(params[0], "name"), "orderId");
      assert.equal(Reflect.get(params[1], "in"), "query");
      assert.equal(Reflect.get(params[1], "required"), false);

      const responses = getOp["responses"];
      assert.ok(isRecord(responses));
      const err422 = responses["422"];
      assert.ok(isRecord(err422));
      const err422Content = err422["content"];
      assert.ok(isRecord(err422Content));
      assert.ok("application/problem+json" in err422Content);

      const ssePath = paths["/v1/orders/{orderId}/events"];
      assert.ok(isRecord(ssePath));
      const sseGet = ssePath["get"];
      assert.ok(isRecord(sseGet));
      const sseRes = sseGet["responses"];
      assert.ok(isRecord(sseRes));
      const sse200 = sseRes["200"];
      assert.ok(isRecord(sse200));
      const sseContent = sse200["content"];
      assert.ok(isRecord(sseContent));
      assert.ok("text/event-stream" in sseContent);
    });

    void it("generates AsyncAPI 3.0 with RFC 6901 $ref escaping and Protobuf with nested types and keyword sanitization", () => {
      const wsContract: ContractIrEntry = {
        name: "billing/v1~events",
        protocol: "ws",
        path: "/ws/billing",
        version: "1.0.0",
        input: SchemaNodeEngine.toIr(
          schema.object({
            message: schema.string(),
            status: schema.enum(["open", "paid"]),
            metadata: schema.record(schema.int()),
            nested: schema.named("LineItem", { amount: schema.number() }),
          }),
        ),
        output: SchemaNodeEngine.toIr(schema.object({ ok: schema.boolean() })),
        errors: [],
      };

      const asyncApi = AsyncApiGenerator.generate({
        title: "Billing Async",
        version: "1.0.0",
        contracts: [wsContract],
      });
      const operations = asyncApi["operations"];
      assert.ok(isRecord(operations));
      const op = operations["handle_billing/v1~events"];
      assert.ok(isRecord(op));
      const channel = op["channel"];
      assert.ok(isRecord(channel));
      assert.equal(channel["$ref"], "#/channels/billing~1v1~0events");
      const reply = op["reply"];
      assert.ok(isRecord(reply));
      const replyMsgs = reply["messages"];
      assert.ok(Array.isArray(replyMsgs));
      assert.equal(
        Reflect.get(replyMsgs[0], "$ref"),
        "#/channels/billing~1v1~0events/messages/outbound",
      );

      const proto = ProtobufGenerator.generate({
        packageName: "voloux.message.v1",
        serviceName: "service",
        contracts: [wsContract],
      });
      assert.match(proto, /^syntax = "proto3";/m);
      assert.match(proto, /package voloux\.message_field\.v1;/);
      assert.match(proto, /service serviceType \{/);
      assert.match(
        proto,
        /rpc BillingV1Events \(stream BillingV1EventsRequest\) returns \(stream BillingV1EventsResponse\);/,
      );
      assert.match(proto, /string message_field = 1;/);
      assert.match(proto, /enum Status \{[\s\S]*STATUS_UNSPECIFIED = 0;[\s\S]*STATUS_OPEN = 1;/);
      assert.match(proto, /map<string, int64> metadata = 3;/);
      assert.match(proto, /message LineItem \{[\s\S]*double amount = 1;/);
    });

    void it("analyzes breaking and non-breaking contract and schema diffs accurately", () => {
      const prevContract: ContractIrEntry = {
        name: "createInvoice",
        protocol: "http",
        method: "POST",
        path: "/v1/invoices",
        version: "1.0.0",
        input: SchemaNodeEngine.toIr(
          schema.object({
            amount: schema.int().min(1),
            code: schema.string().pattern(/^[A-Z]+$/),
            email: schema.string().email(),
          }),
        ),
        output: SchemaNodeEngine.toIr(
          schema.object({
            score: schema.number().min(0).max(100),
            status: schema.enum(["pending", "paid", "void"]),
            ref: schema.string().uuid(),
          }),
        ),
        errors: ["DUPLICATE_INVOICE"],
      };

      const nextContract: ContractIrEntry = {
        ...prevContract,
        method: "PUT",
        input: SchemaNodeEngine.toIr(
          schema.object({
            // int -> number widening on input is non-breaking
            amount: schema.number().min(1),
            // changing regex flags is breaking
            code: schema.string().pattern(/^[A-Z]+$/i),
            // removing format on input is non-breaking
            email: schema.string(),
          }),
        ),
        output: SchemaNodeEngine.toIr(
          schema.object({
            // widening output max bound is breaking
            score: schema.number().min(0).max(200),
            // narrowing output enum (removing "void") is non-breaking, adding "failed" is breaking
            status: schema.enum(["pending", "paid", "failed"]),
            // removing format guarantee on output is breaking
            ref: schema.string(),
          }),
        ),
      };

      const report = ContractDiffAnalyzer.diffContracts([prevContract], [nextContract]);
      assert.equal(report.compatible, false);
      assert.equal(report.recommendedBump, "major");

      const breakingCodes = new Set(report.breaking.map((issue) => issue.code));
      const nonBreakingCodes = new Set(report.nonBreaking.map((issue) => issue.code));

      assert.equal(breakingCodes.has("method_changed"), true);
      assert.equal(breakingCodes.has("pattern_changed"), true);
      assert.equal(breakingCodes.has("output_max_widened"), true);
      assert.equal(breakingCodes.has("output_enum_value_added"), true);
      assert.equal(breakingCodes.has("output_format_removed"), true);

      assert.equal(nonBreakingCodes.has("type_widened"), true);
      assert.equal(nonBreakingCodes.has("format_removed"), true);
      assert.equal(nonBreakingCodes.has("output_enum_value_removed"), true);

      // Output enum narrowing alone is compatible (minor bump)
      const prevOutEnum: SchemaIrNode = SchemaNodeEngine.toIr(schema.enum(["a", "b", "c"]));
      const nextOutEnum: SchemaIrNode = SchemaNodeEngine.toIr(schema.enum(["a", "b"]));
      const enumNarrowReport = ContractDiffAnalyzer.diffSchemas(prevOutEnum, nextOutEnum, "output");
      assert.equal(enumNarrowReport.compatible, true);
      assert.equal(enumNarrowReport.recommendedBump, "minor");
    });
  });

  void describe("compiled validation latency benchmark", () => {
    void it("validates a ~2KB nested JSON payload with p95 <= 0.4ms", () => {
      const orderSchema = schema.object({
        orderId: schema.uuid(),
        tenantId: schema.string().min(3).max(64),
        createdAt: schema.isoDateTime(),
        customer: schema.object({
          email: schema.string().email(),
          tier: schema.enum(["free", "pro", "enterprise"]),
          address: schema.object({
            street: schema.string().min(1),
            city: schema.string().min(1),
            postalCode: schema.string().pattern(/^[0-9]{5}$/),
            country: schema.string().min(2).max(2),
          }),
        }),
        items: schema
          .array(
            schema.object({
              sku: schema.string().min(3),
              title: schema.string().min(1),
              quantity: schema.int().min(1),
              unitPriceCents: schema.int().min(0),
              tags: schema.array(schema.string()),
            }),
          )
          .min(1),
        metadata: schema.record(schema.string()),
      });

      const payload = {
        orderId: "01947100-0000-7000-8000-000000000042",
        tenantId: "tenant_enterprise_001",
        createdAt: "2026-12-17T15:00:00.000Z",
        customer: {
          email: "procurement@enterprise.example.com",
          tier: "enterprise",
          address: {
            street: "100 Market Street Suite 400",
            city: "San Francisco",
            postalCode: "94105",
            country: "US",
          },
        },
        items: Array.from({ length: 12 }, (_unused, idx) => ({
          sku: `SKU-ITEM-${String(idx).padStart(4, "0")}`,
          title: `Enterprise Hardware Module Revision ${idx}`,
          quantity: idx + 1,
          unitPriceCents: 19_900 + idx * 100,
          tags: ["priority", "hardware", `batch-${idx}`],
        })),
        metadata: {
          source: "checkout-web",
          region: "us-west-2",
          correlation: "corr-998877665544332211",
        },
      };

      const byteSize = new TextEncoder().encode(JSON.stringify(payload)).byteLength;
      assert.ok(
        byteSize >= 1800 && byteSize <= 3000,
        `Expected ~2KB payload, got ${byteSize} bytes`,
      );

      const validate = orderSchema.compile();
      // JIT warmup
      for (let i = 0; i < 100; i += 1) {
        const res = validate(payload);
        assert.equal(res.ok, true);
      }

      const samples: number[] = [];
      for (let i = 0; i < 200; i += 1) {
        const start = performance.now();
        const res = validate(payload);
        const elapsed = performance.now() - start;
        assert.equal(res.ok, true);
        samples.push(elapsed);
      }
      samples.sort((a, b) => a - b);
      const p95 = samples[Math.floor(samples.length * 0.95)] ?? Number.POSITIVE_INFINITY;
      assert.ok(
        p95 <= 0.4,
        `Expected compiled 2KB validation p95 <= 0.4ms, got ${p95.toFixed(4)}ms`,
      );
    });
  });
});
