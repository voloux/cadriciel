import { configSchema } from "../constants/config-schema.js";

import type { ConfigSchemaNode } from "../types/config-schema-node.js";

function withDefault(
  schema: Record<string, unknown>,
  defaultValue: string | number | boolean | undefined,
): Record<string, unknown> {
  return defaultValue === undefined ? schema : { ...schema, default: defaultValue };
}

function toJsonSchema(node: ConfigSchemaNode): Record<string, unknown> {
  switch (node.kind) {
    case "object": {
      const properties: Record<string, unknown> = {};
      for (const [key, child] of Object.entries(node.properties)) {
        properties[key] = toJsonSchema(child);
      }
      return {
        type: "object",
        additionalProperties: false,
        ...(node.required === undefined ? {} : { required: [...node.required] }),
        properties,
      };
    }
    case "const": {
      return { const: node.value };
    }
    case "enum": {
      return withDefault({ type: "string", enum: [...node.values] }, node.default);
    }
    case "number": {
      const numeric = withDefault(
        {
          type: node.integer === true ? "integer" : "number",
          ...(node.min === undefined ? {} : { minimum: node.min }),
          ...(node.max === undefined ? {} : { maximum: node.max }),
        },
        node.default,
      );
      if (node.literals === undefined || node.literals.length === 0) {
        return numeric;
      }
      return { oneOf: [numeric, ...node.literals.map((literal) => ({ const: literal }))] };
    }
    case "boolean": {
      return withDefault({ type: "boolean" }, node.default);
    }
    case "color": {
      return {
        type: "string",
        description: "CSS color: #RGB, #RRGGBB, #RRGGBBAA, rgb(), hsl(), or oklch().",
      };
    }
    case "string": {
      return { type: "string" };
    }
    case "fontStack": {
      return { type: "array", minItems: 1, items: { type: "string", minLength: 1 } };
    }
    case "cubicBezier": {
      const x = { type: "number", minimum: 0, maximum: 1 };
      const y = { type: "number" };
      return { type: "array", minItems: 4, maxItems: 4, prefixItems: [x, y, x, y], items: false };
    }
  }
}

/**
 * Emits the JSON Schema (Draft 2020-12) for `voloux.config.json`, generated from the same
 * `configSchema` tree that `validateConfig` enforces at runtime.
 */
export function generateConfigJsonSchema(): Record<string, unknown> {
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: "https://voloux.dev/schemas/config-v1.json",
    title: "Voloux Uniform Configuration",
    ...toJsonSchema(configSchema),
  };
}
