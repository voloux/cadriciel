import { configSchema } from "../constants/config_schema.js";
import { defaultBreakpoints } from "../constants/default_breakpoints.js";

import type { ColorInput } from "../types/color_input.js";
import type { ConfigSchemaNode } from "../types/config_schema_node.js";
import type { ConfigValidationIssue } from "../types/config_validation_issue.js";

/**
 * Encapsulates `VolouxConfig` schema tree walking, validation issue collection, color input format
 * checks, and Draft 2020-12 JSON Schema generation from a single `ConfigSchemaNode` tree.
 */
export class ConfigSchemaModel {
  static readonly #BREAKPOINT_ORDER = ["sm", "md", "lg", "xl", "xxl"] as const;
  static readonly #HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
  static readonly #LENGTH = /^\d+(?:\.\d+)?\s*(?:px|rem)?$/;
  static readonly #OKLCH_COLOR =
    /^oklch\(\s*(?:\d+(?:\.\d+)?%?)\s+(?:\d+(?:\.\d+)?)\s+(?:-?\d+(?:\.\d+)?(?:deg)?)\s*(?:\/\s*(?:\d+(?:\.\d+)?%?))?\s*\)$/;
  static readonly #RGB_COLOR =
    /^rgba?\(\s*\d{1,3}(?:\.\d+)?\s*[,\s]\s*\d{1,3}(?:\.\d+)?\s*[,\s]\s*\d{1,3}(?:\.\d+)?(?:\s*[,/]\s*\d+(?:\.\d+)?%?)?\s*\)$/;
  static readonly #HSL_COLOR =
    /^hsla?\(\s*-?\d+(?:\.\d+)?(?:deg)?\s*[,\s]\s*\d+(?:\.\d+)?%\s*[,\s]\s*\d+(?:\.\d+)?%(?:\s*[,/]\s*\d+(?:\.\d+)?%?)?\s*\)$/;

  readonly #schema: ConfigSchemaNode;

  constructor(schema: ConfigSchemaNode = configSchema) {
    this.#schema = schema;
  }

  getSchema(): ConfigSchemaNode {
    return this.#schema;
  }

  /**
   * Validates an untrusted value against the `VolouxConfig` contract and returns every issue found
   * (an empty array means the value is valid). `"full"` mode enforces the five required root axes;
   * `"partial"` mode validates a `PartialVolouxConfig` override, where root axes and their direct
   * members may be omitted. Unknown keys are reported at every nesting level.
   */
  collectIssues(
    input: unknown,
    mode: "full" | "partial" = "full",
  ): readonly ConfigValidationIssue[] {
    if (!ConfigSchemaModel.#isRecord(input)) {
      return [
        { path: "/", message: "Configuration root must be a JSON object.", code: "invalid-type" },
      ];
    }
    const issues: ConfigValidationIssue[] = [];
    ConfigSchemaModel.#walk(this.#schema, input, "", "", true, 0, { mode, issues });
    ConfigSchemaModel.#checkBreakpointOrder(input, issues);
    return issues;
  }

  /**
   * Emits the JSON Schema (Draft 2020-12) for `voloux.config.json`, generated from the same schema
   * tree enforced at runtime.
   */
  generateJsonSchema(): Record<string, unknown> {
    return {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      $id: "https://voloux.dev/schemas/config-v1.json",
      title: "Voloux Uniform Configuration",
      ...ConfigSchemaModel.#toJsonSchema(this.#schema),
    };
  }

  static isValidColorInput(value: unknown): value is ColorInput {
    if (typeof value !== "string") {
      return false;
    }
    const trimmed = value.trim();
    return (
      ConfigSchemaModel.#HEX_COLOR.test(trimmed) ||
      ConfigSchemaModel.#OKLCH_COLOR.test(trimmed) ||
      ConfigSchemaModel.#RGB_COLOR.test(trimmed) ||
      ConfigSchemaModel.#HSL_COLOR.test(trimmed)
    );
  }

  static #isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  static #isFiniteNumber(value: unknown): value is number {
    return typeof value === "number" && Number.isFinite(value);
  }

  static #editDistance(a: string, b: string): number {
    let previous = Array.from({ length: b.length + 1 }, (_unused, index) => index);
    for (let i = 1; i <= a.length; i += 1) {
      const current = [i];
      for (let j = 1; j <= b.length; j += 1) {
        const substitution = (previous[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1);
        current.push(Math.min((previous[j] ?? 0) + 1, (current[j - 1] ?? 0) + 1, substitution));
      }
      previous = current;
    }
    return previous[b.length] ?? 0;
  }

  static #suggest(value: string, candidates: readonly string[]): string {
    const needle = value.toLowerCase();
    let best: string | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const candidate of candidates) {
      const distance = ConfigSchemaModel.#editDistance(needle, candidate.toLowerCase());
      if (distance < bestDistance) {
        best = candidate;
        bestDistance = distance;
      }
    }
    const threshold = Math.max(1, Math.floor(value.length / 3));
    return best !== null && bestDistance <= threshold ? ` Did you mean "${best}"?` : "";
  }

  static #describeProperty(label: string, required: boolean): string {
    return `${required ? "Required" : "Optional"} property "${label}"`;
  }

  static #checkLeaf(
    node: Exclude<ConfigSchemaNode, { readonly kind: "object" }>,
    value: unknown,
    path: string,
    label: string,
    required: boolean,
    issues: ConfigValidationIssue[],
  ): void {
    const property = ConfigSchemaModel.#describeProperty(label, required);
    const typeCode = value === undefined ? "missing-required" : "invalid-type";
    switch (node.kind) {
      case "const": {
        if (value !== node.value) {
          issues.push({
            path,
            message: `${property} must be ${JSON.stringify(node.value)}.`,
            code: typeof value === "string" ? "invalid-value" : typeCode,
          });
        }
        return;
      }
      case "enum": {
        if (typeof value !== "string" || !node.values.includes(value)) {
          const hint =
            typeof value === "string" ? ConfigSchemaModel.#suggest(value, node.values) : "";
          issues.push({
            path,
            message: `${property} must be one of: ${node.values.join(", ")}.${hint}`,
            code: typeof value === "string" ? "invalid-value" : typeCode,
          });
        }
        return;
      }
      case "number": {
        if (typeof value === "string" && node.literals?.includes(value) === true) {
          return;
        }
        const min = node.min ?? Number.NEGATIVE_INFINITY;
        const max = node.max ?? Number.POSITIVE_INFINITY;
        const isValid =
          ConfigSchemaModel.#isFiniteNumber(value) &&
          value >= min &&
          value <= max &&
          (node.integer !== true || Number.isInteger(value));
        if (isValid) {
          return;
        }
        const noun = node.integer === true ? "an integer" : "a finite number";
        const literalList = (node.literals ?? []).map((literal) => ` or "${literal}"`).join("");
        // A finite number of the wrong magnitude still resolves; anything else is unusable.
        const code = ConfigSchemaModel.#isFiniteNumber(value) ? "out-of-range" : typeCode;
        if (node.min === undefined || node.max === undefined) {
          issues.push({ path, message: `${property} must be ${noun}${literalList}.`, code });
        } else {
          issues.push({
            path,
            message: `Expected ${noun} between ${node.min} and ${node.max}${literalList}.`,
            code,
          });
        }
        return;
      }
      case "boolean": {
        if (typeof value !== "boolean") {
          issues.push({ path, message: `${property} must be a boolean.`, code: typeCode });
        }
        return;
      }
      case "color": {
        if (!ConfigSchemaModel.isValidColorInput(value)) {
          issues.push({
            path,
            message: required
              ? `${property} must be a valid color string.`
              : "Expected a valid hex, rgb(), hsl(), or oklch() color string.",
            code: typeof value === "string" ? "invalid-value" : typeCode,
          });
        }
        return;
      }
      case "string": {
        if (typeof value !== "string") {
          issues.push({ path, message: `${property} must be a string.`, code: typeCode });
        }
        return;
      }
      case "length": {
        if (typeof value !== "string" || !ConfigSchemaModel.#LENGTH.test(value.trim())) {
          issues.push({
            path,
            message: 'Expected a length such as "8px", "0.5rem", or "0".',
            code: typeof value === "string" ? "invalid-value" : typeCode,
          });
        }
        return;
      }
      case "fontStack": {
        const isValid =
          Array.isArray(value) &&
          value.length > 0 &&
          value.every((entry) => typeof entry === "string" && entry.trim().length > 0);
        if (!isValid) {
          issues.push({
            path,
            message: `${property} must be a non-empty string array.`,
            code: typeCode,
          });
        }
        return;
      }
      case "cubicBezier": {
        const isValid =
          Array.isArray(value) &&
          value.length === 4 &&
          value.every((entry) => ConfigSchemaModel.#isFiniteNumber(entry)) &&
          [value[0], value[2]].every(
            (x) => ConfigSchemaModel.#isFiniteNumber(x) && x >= 0 && x <= 1,
          );
        if (!isValid) {
          issues.push({
            path,
            message: `${property} must be a cubic-bezier tuple [x1, y1, x2, y2] of four finite numbers with x1 and x2 between 0 and 1.`,
            code: typeCode,
          });
        }
      }
    }
  }

  static #walk(
    node: ConfigSchemaNode,
    value: unknown,
    path: string,
    label: string,
    required: boolean,
    depth: number,
    context: { readonly mode: "full" | "partial"; readonly issues: ConfigValidationIssue[] },
  ): void {
    if (node.kind !== "object") {
      ConfigSchemaModel.#checkLeaf(node, value, path, label, required, context.issues);
      return;
    }
    if (!ConfigSchemaModel.#isRecord(value)) {
      context.issues.push({
        path,
        message: `${ConfigSchemaModel.#describeProperty(label, required)} must be an object.`,
        code: value === undefined ? "missing-required" : "invalid-type",
      });
      return;
    }
    const knownKeys = Object.keys(node.properties);
    for (const key of Object.keys(value)) {
      if (!Object.hasOwn(node.properties, key)) {
        const childLabel = label === "" ? key : `${label}.${key}`;
        context.issues.push({
          path: `${path}/${key}`,
          message: `Unknown configuration property "${childLabel}".${ConfigSchemaModel.#suggest(key, knownKeys)}`,
          code: "unknown-property",
        });
      }
    }
    for (const key of knownKeys) {
      const child = node.properties[key];
      if (child === undefined) {
        continue;
      }
      // A partial config (nested provider override) may omit the root axes and their direct
      // members; deeper `required` lists (font stacks, spring triplets) always apply because
      // those objects replace the inherited value wholesale.
      const isRequired =
        node.required?.includes(key) === true && (context.mode === "full" || depth >= 2);
      const childValue = value[key];
      if (childValue === undefined && !isRequired) {
        continue;
      }
      ConfigSchemaModel.#walk(
        child,
        childValue,
        `${path}/${key}`,
        label === "" ? key : `${label}.${key}`,
        isRequired,
        depth + 1,
        context,
      );
    }
  }

  static #checkBreakpointOrder(
    input: Record<string, unknown>,
    issues: ConfigValidationIssue[],
  ): void {
    const layout = input.layout;
    if (!ConfigSchemaModel.#isRecord(layout) || !ConfigSchemaModel.#isRecord(layout.breakpoints)) {
      return;
    }
    const breakpoints = layout.breakpoints;
    let previous = Number.NEGATIVE_INFINITY;
    for (const name of ConfigSchemaModel.#BREAKPOINT_ORDER) {
      const candidate = breakpoints[name];
      const resolved = ConfigSchemaModel.#isFiniteNumber(candidate)
        ? candidate
        : defaultBreakpoints[name];
      if (resolved <= previous) {
        issues.push({
          path: "/layout/breakpoints",
          message:
            'Optional property "layout.breakpoints" must be strictly ascending (sm < md < lg < xl < xxl) after defaults are applied.',
          code: "inconsistent",
        });
        return;
      }
      previous = resolved;
    }
  }

  static #withDefault(
    schema: Record<string, unknown>,
    defaultValue: string | number | boolean | undefined,
  ): Record<string, unknown> {
    return defaultValue === undefined ? schema : { ...schema, default: defaultValue };
  }

  static #toJsonSchema(node: ConfigSchemaNode): Record<string, unknown> {
    switch (node.kind) {
      case "object": {
        const properties: Record<string, unknown> = {};
        for (const [key, child] of Object.entries(node.properties)) {
          properties[key] = ConfigSchemaModel.#toJsonSchema(child);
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
        return ConfigSchemaModel.#withDefault(
          { type: "string", enum: [...node.values] },
          node.default,
        );
      }
      case "number": {
        const numeric = ConfigSchemaModel.#withDefault(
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
        return ConfigSchemaModel.#withDefault({ type: "boolean" }, node.default);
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
      case "length": {
        return { type: "string", pattern: ConfigSchemaModel.#LENGTH.source };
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
}
