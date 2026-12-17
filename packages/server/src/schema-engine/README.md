# Schema Engine Substrate

`@voloux/server/schema-engine` provides the schema builder, compiled runtime validators, intermediate representation (IR) serializer, multi-protocol artifact generators, and compatibility diff analyzer for `@voloux/server`. One schema definition drives TypeScript type inference, ingress validation, field-level metadata classification, and generated OpenAPI, AsyncAPI, JSON Schema, and Protocol Buffers artifacts. This module is a universal ES2024 substrate with zero `node:*` imports.

## Responsibilities

- **Single-source schema modeling:** Builds immutable abstract syntax tree nodes via `schema` and infers exact readonly TypeScript types via `Infer<TSchema>`.
- **Hardened runtime validation:** Compiles cached validators that strip unknown object keys by default, block prototype-pollution keys (`__proto__`, `constructor`, `prototype`), enforce nesting depth and record key limits, and execute custom refinements.
- **Data classification and IR export:** Attaches classification flags (`pii`, `secret`, `encrypted`, `blindIndexed`, `immutable`, and `deprecated`) while serializing nodes to `SchemaIrNode` graphs with optional server-only metadata stripping.
- **Specification generation and compatibility diffing:** Emits JSON Schema Draft 2020-12, OpenAPI 3.1.0, AsyncAPI 3.0.0, and `proto3` outputs and computes directional breaking versus non-breaking diffs through `ContractDiffAnalyzer`.

## Usage

```ts
import {
  ContractDiffAnalyzer,
  JsonSchemaGenerator,
  schema,
  SchemaNodeEngine,
} from "@voloux/server/schema-engine";

import type { Infer } from "@voloux/server/schema-engine";

const userInputV1 = schema.named("CreateUser", {
  email: schema.string().trim().email().pii().blindIndexed(),
  age: schema.int().min(18).max(130),
  role: schema.enum(["member", "admin"] as const).default("member"),
});

type CreateUserInput = Infer<typeof userInputV1>;

const validate = userInputV1.compile({ maxDepth: 16 });
const parsed = validate({ email: "  ada@example.com ", age: 32 });
if (parsed.ok) {
  const user: CreateUserInput = parsed.value;
  console.log(user.email, user.role);
}

const jsonSchema = JsonSchemaGenerator.generateDocument("CreateUser", userInputV1);
const userInputV2 = schema.named("CreateUser", {
  email: schema.string().trim().email().pii().blindIndexed(),
  age: schema.int().min(21).max(130),
  role: schema.enum(["member", "admin"] as const).default("member"),
});
const report = ContractDiffAnalyzer.diffSchemas(
  SchemaNodeEngine.toIr(userInputV1),
  SchemaNodeEngine.toIr(userInputV2),
  "input",
);
console.log(jsonSchema["$schema"], report.compatible, report.recommendedBump);
```

## Exports, Props, and Options

Every builder, compiler, generator, diff analyzer, and type listed below is re-exported from `@voloux/server/schema-engine`.

### Runtime Builders, Compiler, Generators, and Diff Engine

| Export                 | Kind            | Key Methods and Signatures                                                                                                    | Defaults and Constraints                                                                                                                                                                       |
| :--------------------- | :-------------- | :---------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `schema`               | Constant object | `string`, `uuid`, `isoDateTime`, `number`, `int`, `boolean`, `literal`, `enum`, `object`, `named`, `array`, `record`, `union` | Convenience alias for `SchemaNodeEngine` static builders; `named(name, shape)` assigns `metadata.name` to an object node.                                                                      |
| `SchemaNodeEngine`     | Class           | Static builders plus `toIr(node, options?)`                                                                                   | `toIr` defaults `options.stripServerOnlyMetadata` to `false`; setting `true` strips `pii`, `secret`, `encrypted`, and `blindIndexed` from emitted IR.                                          |
| `JsonSchemaGenerator`  | Class           | `fromNode(node)`, `fromIr(ir)`, `generateDocument(title, node)`                                                               | Strips server-only metadata via `toIr`, emits Draft 2020-12 (`$schema`), maps `nullable` to `anyOf`, `immutable` to `readOnly`, and `passthrough` to `additionalProperties`.                   |
| `OpenApiGenerator`     | Class           | `generate({ title, version, contracts, servers?, securitySchemes? })`                                                         | Emits OpenAPI `3.1.0` for `http` and `sse` contracts (default method `GET` for `sse`, `POST` for `http`), path and query parameters, and RFC 9457 Problem Details for `400`, `401`, and `422`. |
| `AsyncApiGenerator`    | Class           | `generate({ title, version, contracts })`                                                                                     | Emits AsyncAPI `3.0.0` channels and `handle_<name>` receive operations for `ws` and `event` contracts, adding `reply` blocks for `ws`.                                                         |
| `ProtobufGenerator`    | Class           | `generate({ packageName, serviceName, contracts })`                                                                           | Emits `proto3` services, messages, nested enums with `_UNSPECIFIED = 0`, skips reserved wire tags `19000–19999`, and adds `stream` for `ws` requests/responses and `sse` responses.            |
| `ContractDiffAnalyzer` | Class           | `diffSchemas(previous, next, direction = "input")`, `diffContracts(previous, next)`                                           | Classifies directional input/output changes into `breaking` and `nonBreaking` issues and returns `recommendedBump` (`"major"`, `"minor"`, `"patch"`, or `"none"`).                             |

_Source: `packages/server/src/schema-engine/index.ts`, `builders/`, `compilers/`, `generators/`, and `diff/`._

### Node Modifiers, Options, and Exported Types

| Export or Option                         | Type or Signature                                                                                                                                         | Default                   | Constraints and Behavior                                                                                                                                 |
| :--------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SchemaParseOptions.maxDepth`            | `number \| undefined`                                                                                                                                     | `64`                      | Maximum container nesting depth; throws `RangeError` if negative, non-finite, or non-integer; exceeded inputs return `max_depth_exceeded`.               |
| `SchemaParseOptions.maxRecordKeys`       | `number \| undefined`                                                                                                                                     | `undefined`               | Optional cap on keys in `record` nodes; throws `RangeError` if negative, non-finite, or non-integer; exceeded inputs return `too_big`.                   |
| `SchemaNode<TOutput>` modifiers          | `parse`, `compile`, `optional`, `nullable`, `default`, `pii`, `secret`, `encrypted`, `blindIndexed`, `immutable`, `deprecated`, `describe`, `refine`      | Flags `false`; path `"$"` | `default(value)` validates eagerly and throws `TypeError` on invalid defaults; `compile()` caches the default validator per node.                        |
| `StringSchemaNode` modifiers             | `min`, `max`, `trim`, `email`, `uuid`, `isoDateTime`, `pattern`                                                                                           | Unbounded; `trim: false`  | Throws `RangeError` if `min` or `max` is `NaN`, negative, or `min > max`; `trim()` runs before length and format checks.                                 |
| `NumberSchemaNode` / `ArraySchemaNode`   | `min`, `max`, plus `int()` on numbers                                                                                                                     | Unbounded                 | Rejects non-finite numbers (`NaN`, `Infinity`); `int()` requires `Number.isSafeInteger`; array bounds reject negative lengths or `min > max`.            |
| `ObjectSchemaNode<TShape>`               | `shape`, `passthrough(auditReason)`                                                                                                                       | `passthrough: false`      | Unknown keys are stripped unless `passthrough` is enabled; throws `TypeError` if `auditReason` is empty or whitespace.                                   |
| Node and inference types                 | `AnySchemaNode`, `CompiledValidator`, `SchemaParseResult`, `Infer`, `InferObjectShape`, `SchemaKind`, `SchemaMetadata`, `SchemaRefinement`, `SchemaShape` | Readonly types            | `SchemaParseResult<T>` aliases `Result<T, readonly FieldValidationIssue[]>`; `SchemaKind` covers 10 primitive and composite kinds.                       |
| `SchemaIrNode` and `ContractIrEntry`     | Serializable AST and contract IR interfaces                                                                                                               | Readonly types            | Intermediate representation consumed by `JsonSchemaGenerator`, `OpenApiGenerator`, `AsyncApiGenerator`, `ProtobufGenerator`, and `ContractDiffAnalyzer`. |
| `SchemaDiffIssue` and `SchemaDiffReport` | `{ severity, path, code, message }` and `{ compatible, recommendedBump, breaking, nonBreaking }`                                                          | Readonly types            | Output contract returned by `ContractDiffAnalyzer.diffSchemas` and `ContractDiffAnalyzer.diffContracts`.                                                 |

_Source: `packages/server/src/schema-engine/types/` and `compilers/schema_node_engine.ts`._

## Layout and Scoped Tests

- **`builders/`:** Exports the `schema` builder namespace.
- **`compilers/`:** Implements `SchemaNodeEngine` validation, compilation, and IR conversion.
- **`diff/`:** Implements `ContractDiffAnalyzer` for schema and contract compatibility analysis.
- **`generators/`:** Implements `JsonSchemaGenerator`, `OpenApiGenerator`, `AsyncApiGenerator`, and `ProtobufGenerator`.
- **`types/`:** Exports 19 AST, metadata, inference, IR, and diff report TypeScript types.
- **`tests/`:** Unit and compatibility verification suite in `schema_engine.test.ts`.

Build the package before running the scoped test file because tests import compiled JavaScript artifacts from `packages/server/dist/schema-engine/`.

```bash
pnpm --filter @voloux/server run build
node --test packages/server/src/schema-engine/tests/schema_engine.test.ts
```
