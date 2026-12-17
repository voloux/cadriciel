import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { describe, it } from "node:test";

import {
  AsyncApiGenerator,
  ContractDiffAnalyzer,
  JsonSchemaGenerator,
  OpenApiGenerator,
  ProtobufGenerator,
  schema,
  SchemaNodeEngine,
} from "../dist/index.js";

function asRecord(value: unknown): Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? { ...value } : {};
}

void describe("Schema Engine and Metadata Algebra (Section 3.1)", () => {
  void it("validates schemas, strips unknown keys by default, and supports audited passthrough", () => {
    const userSchema = schema.named("UserDto", {
      userId: schema.uuid(),
      email: schema.string().email().pii(),
      displayName: schema.string().min(1).max(100),
      role: schema.enum(["member", "admin"]),
      createdAt: schema.isoDateTime(),
      secretNote: schema.string().secret().optional(),
    });

    const parsed = userSchema.parse({
      userId: "01947100-0000-7000-8000-000000000001",
      email: "ada@example.com",
      displayName: "Ada Lovelace",
      role: "admin",
      createdAt: "2026-12-16T10:00:00Z",
      massAssignmentAdminFlag: true,
    });

    assert.equal(parsed.ok, true);
    assert.equal(parsed.value.email, "ada@example.com");
    assert.equal("massAssignmentAdminFlag" in parsed.value, false);

    const passthroughSchema = schema
      .object({ id: schema.string() })
      .passthrough("Audited webhook envelope");
    const ptRes = passthroughSchema.parse({ id: "evt-1", extra: 42 });
    assert.equal(ptRes.ok, true);
    assert.equal(asRecord(ptRes.value)["extra"], 42);
  });

  void it("emits JSON Schema, OpenAPI 3.1, AsyncAPI 3.0, and Protobuf from the same AST", () => {
    const input = schema.object({
      userId: schema.uuid(),
      iban: schema.string().encrypted().blindIndexed(),
    });
    const output = schema.object({ ok: schema.boolean(), balanceCents: schema.int().min(0) });

    const jsonSchema = JsonSchemaGenerator.generateDocument("UserInput", input);
    assert.equal(jsonSchema["$schema"], "https://json-schema.org/draft/2020-12/schema");
    assert.equal(jsonSchema["additionalProperties"], false);

    const irContracts = [
      {
        name: "getUser",
        protocol: "http" as const,
        method: "GET" as const,
        path: "/v1/users/:userId",
        version: "1.0.0",
        input: SchemaNodeEngine.toIr(input, { stripServerOnlyMetadata: true }),
        output: SchemaNodeEngine.toIr(output, { stripServerOnlyMetadata: true }),
        errors: ["UserNotFound"],
      },
      {
        name: "watchUserStatus",
        protocol: "ws" as const,
        path: "/v1/users/:userId/status",
        version: "1.0.0",
        input: SchemaNodeEngine.toIr(input, { stripServerOnlyMetadata: true }),
        output: SchemaNodeEngine.toIr(output, { stripServerOnlyMetadata: true }),
        errors: [],
      },
    ];

    const openApi = OpenApiGenerator.generate({
      title: "Users API",
      version: "1.0.0",
      contracts: irContracts,
    });
    assert.equal(openApi["openapi"], "3.1.0");
    assert.ok("/v1/users/{userId}" in asRecord(openApi["paths"]));

    const asyncApi = AsyncApiGenerator.generate({
      title: "Users Events",
      version: "1.0.0",
      contracts: irContracts,
    });
    assert.equal(asyncApi["asyncapi"], "3.0.0");

    const proto = ProtobufGenerator.generate({
      packageName: "voloux.users.v1",
      serviceName: "UsersService",
      contracts: irContracts,
    });
    assert.ok(proto.includes('syntax = "proto3";'));
    assert.ok(proto.includes("rpc GetUser"));
    assert.ok(proto.includes("stream WatchUserStatusResponse"));
  });

  void it("blocks breaking contract evolution and permits additive optional fields", () => {
    const v1 = SchemaNodeEngine.toIr(
      schema.object({ id: schema.uuid(), status: schema.enum(["open", "closed"]) }),
    );
    const v1Minor = SchemaNodeEngine.toIr(
      schema.object({
        id: schema.uuid(),
        status: schema.enum(["open", "closed", "pending"]),
        notes: schema.string().optional(),
      }),
    );
    const minorDiff = ContractDiffAnalyzer.diffSchemas(v1, v1Minor, "input");
    assert.equal(minorDiff.compatible, true);
    assert.equal(minorDiff.recommendedBump, "minor");

    const v2Breaking = SchemaNodeEngine.toIr(
      schema.object({
        id: schema.uuid(),
        status: schema.enum(["open"]),
        requiredExtra: schema.int(),
      }),
    );
    const breakingDiff = ContractDiffAnalyzer.diffSchemas(v1, v2Breaking, "input");
    assert.equal(breakingDiff.compatible, false);
    assert.equal(breakingDiff.recommendedBump, "major");
    assert.ok(breakingDiff.breaking.length >= 2);
  });

  void it("meets p95 validation and stripping latency target (<= 0.4 ms on 2 KB nested JSON)", () => {
    const itemSchema = schema.object({
      id: schema.string(),
      label: schema.string().min(1).max(64),
      amountCents: schema.int().min(0),
      active: schema.boolean(),
      tags: schema.array(schema.string()),
    });
    const batchSchema = schema.object({
      requestId: schema.uuid(),
      items: schema.array(itemSchema),
    });
    const compiled = batchSchema.compile();

    const payload = {
      requestId: "01947100-0000-7000-8000-000000000001",
      rogueField: "must-strip",
      items: Array.from({ length: 16 }, (_item, idx) => ({
        id: `item-${idx}`,
        label: `Ledger entry number ${idx} with payload text`,
        amountCents: 1000 + idx,
        active: idx % 2 === 0,
        tags: ["settlement", "ledger", "v1"],
        unexpectedNested: "drop-me",
      })),
    };
    assert.ok(Buffer.byteLength(JSON.stringify(payload), "utf8") >= 1800);

    for (let i = 0; i < 50; i += 1) {
      compiled(payload);
    }

    const timings: number[] = [];
    for (let i = 0; i < 200; i += 1) {
      const start = performance.now();
      const res = compiled(payload);
      const elapsed = performance.now() - start;
      assert.equal(res.ok, true);
      timings.push(elapsed);
    }
    timings.sort((a, b) => a - b);
    const p95 = timings[Math.floor(timings.length * 0.95)] ?? 0;
    assert.ok(p95 <= 0.4, `Expected p95 <= 0.4 ms, got ${p95.toFixed(4)} ms`);
  });
});
