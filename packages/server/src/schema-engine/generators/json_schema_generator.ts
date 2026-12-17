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
    const annotations = JsonSchemaGenerator.#extractAnnotations(ir);
    const core = JsonSchemaGenerator.#convertCore(ir);
    if (ir.nullable) {
      return { ...annotations, anyOf: [core, { type: "null" }] };
    }
    return { ...annotations, ...core };
  }

  static generateDocument(title: string, node: AnySchemaNode): Readonly<Record<string, unknown>> {
    return {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      ...JsonSchemaGenerator.fromNode(node),
      title,
    };
  }

  static #extractAnnotations(ir: SchemaIrNode): Record<string, unknown> {
    return {
      ...(ir.name === undefined ? {} : { title: ir.name }),
      ...(ir.description === undefined ? {} : { description: ir.description }),
      ...(ir.hasDefault === true ? { default: ir.defaultValue } : {}),
      ...(ir.immutable === true ? { readOnly: true } : {}),
      ...(ir.deprecatedSunsetDate === undefined
        ? {}
        : { deprecated: true, "x-sunset": ir.deprecatedSunsetDate }),
    };
  }

  static #setSafeProperty(target: Record<string, unknown>, key: string, value: unknown): void {
    Object.defineProperty(target, key, {
      value,
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }

  static #convertCore(ir: SchemaIrNode): Record<string, unknown> {
    switch (ir.kind) {
      case "string": {
        return {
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
          type: ir.kind,
          ...(ir.min === undefined ? {} : { minimum: ir.min }),
          ...(ir.max === undefined ? {} : { maximum: ir.max }),
        };
      }
      case "boolean": {
        return { type: "boolean" };
      }
      case "literal": {
        return { const: ir.literalValue };
      }
      case "enum": {
        return { type: "string", enum: ir.enumValues ?? [] };
      }
      case "object": {
        const properties: Record<string, unknown> = {};
        const required: string[] = [];
        for (const [key, propIr] of Object.entries(ir.properties ?? {})) {
          JsonSchemaGenerator.#setSafeProperty(properties, key, JsonSchemaGenerator.fromIr(propIr));
          if (!propIr.optional) {
            required.push(key);
          }
        }
        return {
          type: "object",
          properties,
          ...(required.length > 0 ? { required } : {}),
          additionalProperties: ir.passthrough === true,
        };
      }
      case "array": {
        return {
          type: "array",
          ...(ir.element === undefined ? {} : { items: JsonSchemaGenerator.fromIr(ir.element) }),
          ...(ir.min === undefined ? {} : { minItems: ir.min }),
          ...(ir.max === undefined ? {} : { maxItems: ir.max }),
        };
      }
      case "record": {
        return {
          type: "object",
          additionalProperties:
            ir.valueSchema === undefined ? true : JsonSchemaGenerator.fromIr(ir.valueSchema),
        };
      }
      case "union": {
        return { anyOf: (ir.variants ?? []).map((variant) => JsonSchemaGenerator.fromIr(variant)) };
      }
    }
  }
}
