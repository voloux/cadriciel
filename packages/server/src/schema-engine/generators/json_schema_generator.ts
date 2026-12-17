import { SchemaNodeEngine } from "../compilers/schema_node_engine.js";

import type { AnySchemaNode } from "../types/any_schema_node.js";
import type { SchemaIrNode } from "../types/schema_ir_node.js";

export class JsonSchemaGenerator {
  static fromNode(node: AnySchemaNode): Readonly<Record<string, unknown>> {
    return JsonSchemaGenerator.fromIr(
      SchemaNodeEngine.toIr(node, { stripServerOnlyMetadata: true }),
    );
  }

  static fromIr(ir: SchemaIrNode): Readonly<Record<string, unknown>> {
    const base = JsonSchemaGenerator.#convertCore(ir);
    if (ir.nullable) {
      return { anyOf: [base, { type: "null" }] };
    }
    return base;
  }

  static generateDocument(title: string, node: AnySchemaNode): Readonly<Record<string, unknown>> {
    return {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      title,
      ...JsonSchemaGenerator.fromNode(node),
    };
  }

  static #convertCore(ir: SchemaIrNode): Record<string, unknown> {
    const common: Record<string, unknown> = {
      ...(ir.name === undefined ? {} : { title: ir.name }),
      ...(ir.description === undefined ? {} : { description: ir.description }),
      ...(ir.deprecatedSunsetDate === undefined ? {} : { deprecated: true }),
    };

    switch (ir.kind) {
      case "string": {
        return {
          ...common,
          type: "string",
          ...(ir.min === undefined ? {} : { minLength: ir.min }),
          ...(ir.max === undefined ? {} : { maxLength: ir.max }),
          ...(ir.pattern === undefined ? {} : { pattern: ir.pattern }),
          ...(ir.format === undefined
            ? {}
            : { format: ir.format === "iso-date-time" ? "date-time" : ir.format }),
        };
      }
      case "number":
      case "integer": {
        return {
          ...common,
          type: ir.kind,
          ...(ir.min === undefined ? {} : { minimum: ir.min }),
          ...(ir.max === undefined ? {} : { maximum: ir.max }),
        };
      }
      case "boolean": {
        return { ...common, type: "boolean" };
      }
      case "literal": {
        return { ...common, const: ir.literalValue };
      }
      case "enum": {
        return { ...common, type: "string", enum: ir.enumValues ?? [] };
      }
      case "object": {
        const properties: Record<string, unknown> = {};
        const required: string[] = [];
        for (const [key, propIr] of Object.entries(ir.properties ?? {})) {
          properties[key] = JsonSchemaGenerator.fromIr(propIr);
          if (!propIr.optional) {
            required.push(key);
          }
        }
        return {
          ...common,
          type: "object",
          properties,
          ...(required.length > 0 ? { required } : {}),
          additionalProperties: ir.passthrough === true,
        };
      }
      case "array": {
        return {
          ...common,
          type: "array",
          ...(ir.element === undefined ? {} : { items: JsonSchemaGenerator.fromIr(ir.element) }),
          ...(ir.min === undefined ? {} : { minItems: ir.min }),
          ...(ir.max === undefined ? {} : { maxItems: ir.max }),
        };
      }
      case "record": {
        return {
          ...common,
          type: "object",
          additionalProperties:
            ir.valueSchema === undefined ? true : JsonSchemaGenerator.fromIr(ir.valueSchema),
        };
      }
      case "union": {
        return {
          ...common,
          anyOf: (ir.variants ?? []).map((variant) => JsonSchemaGenerator.fromIr(variant)),
        };
      }
    }
  }
}
