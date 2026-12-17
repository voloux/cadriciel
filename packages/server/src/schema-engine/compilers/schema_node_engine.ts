import { err, ok } from "../../result-pipeline/index.js";

import type { FieldValidationIssue } from "../../result-pipeline/index.js";
import type { AnySchemaNode } from "../types/any_schema_node.js";
import type { ArraySchemaNode } from "../types/array_schema_node.js";
import type { CompiledValidator } from "../types/compiled_validator.js";
import type { Infer } from "../types/infer.js";
import type { InferObjectShape } from "../types/infer_object_shape.js";
import type { NumberSchemaNode } from "../types/number_schema_node.js";
import type { ObjectSchemaNode } from "../types/object_schema_node.js";
import type { SchemaIrNode } from "../types/schema_ir_node.js";
import type { SchemaKind } from "../types/schema_kind.js";
import type { SchemaMetadata } from "../types/schema_metadata.js";
import type { SchemaNode } from "../types/schema_node.js";
import type { SchemaParseResult } from "../types/schema_parse_result.js";
import type { SchemaShape } from "../types/schema_shape.js";
import type { StringSchemaNode } from "../types/string_schema_node.js";

export class SchemaNodeEngine {
  static readonly #EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  static readonly #UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  static readonly #ISO_DATE_TIME_REGEX =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;

  static string(): StringSchemaNode {
    return SchemaNodeEngine.#createStringNode(SchemaNodeEngine.#baseMetadata());
  }

  static uuid(): StringSchemaNode {
    return SchemaNodeEngine.string().uuid();
  }

  static isoDateTime(): StringSchemaNode {
    return SchemaNodeEngine.string().isoDateTime();
  }

  static number(): NumberSchemaNode {
    return SchemaNodeEngine.#createNumberNode("number", SchemaNodeEngine.#baseMetadata());
  }

  static int(): NumberSchemaNode {
    return SchemaNodeEngine.#createNumberNode("integer", SchemaNodeEngine.#baseMetadata());
  }

  static boolean(): SchemaNode<boolean> {
    return SchemaNodeEngine.#createBaseNode<boolean>("boolean", SchemaNodeEngine.#baseMetadata());
  }

  static literal<const TValue extends string | number | boolean>(
    value: TValue,
  ): SchemaNode<TValue> {
    return SchemaNodeEngine.#createBaseNode<TValue>("literal", {
      ...SchemaNodeEngine.#baseMetadata(),
      literalValue: value,
    });
  }

  static enum<const TValues extends readonly [string, ...string[]]>(
    values: TValues,
  ): SchemaNode<TValues[number]> {
    return SchemaNodeEngine.#createBaseNode<TValues[number]>("enum", {
      ...SchemaNodeEngine.#baseMetadata(),
      enumValues: [...values],
    });
  }

  static object<TShape extends SchemaShape>(shape: TShape): ObjectSchemaNode<TShape> {
    return SchemaNodeEngine.#createObjectNode(shape, {
      ...SchemaNodeEngine.#baseMetadata(),
      shape,
    });
  }

  static named<TShape extends SchemaShape>(name: string, shape: TShape): ObjectSchemaNode<TShape> {
    return SchemaNodeEngine.#createObjectNode(shape, {
      ...SchemaNodeEngine.#baseMetadata(),
      name,
      shape,
    });
  }

  static array<TElement>(element: SchemaNode<TElement>): ArraySchemaNode<TElement> {
    return SchemaNodeEngine.#createArrayNode<TElement>({
      ...SchemaNodeEngine.#baseMetadata(),
      element,
    });
  }

  static record<TValue>(
    valueSchema: SchemaNode<TValue>,
  ): SchemaNode<Readonly<Record<string, TValue>>> {
    return SchemaNodeEngine.#createBaseNode<Readonly<Record<string, TValue>>>("record", {
      ...SchemaNodeEngine.#baseMetadata(),
      valueSchema,
    });
  }

  static union<TVariants extends readonly AnySchemaNode[]>(
    variants: TVariants,
  ): SchemaNode<Infer<TVariants[number]>> {
    return SchemaNodeEngine.#createBaseNode<Infer<TVariants[number]>>("union", {
      ...SchemaNodeEngine.#baseMetadata(),
      variants,
    });
  }

  static toIr(
    node: AnySchemaNode,
    options: { readonly stripServerOnlyMetadata?: boolean } = {},
  ): SchemaIrNode {
    const strip = options.stripServerOnlyMetadata === true;
    const { metadata } = node;
    let properties: Record<string, SchemaIrNode> | undefined;
    if (metadata.shape !== undefined) {
      properties = {};
      for (const [key, fieldNode] of Object.entries(metadata.shape)) {
        properties[key] = SchemaNodeEngine.toIr(fieldNode, options);
      }
    }
    const element =
      metadata.element === undefined ? undefined : SchemaNodeEngine.toIr(metadata.element, options);
    const valueSchema =
      metadata.valueSchema === undefined
        ? undefined
        : SchemaNodeEngine.toIr(metadata.valueSchema, options);
    const variants =
      metadata.variants === undefined
        ? undefined
        : metadata.variants.map((variant) => SchemaNodeEngine.toIr(variant, options));

    return {
      kind: node.kind,
      ...(metadata.name === undefined ? {} : { name: metadata.name }),
      ...(metadata.description === undefined ? {} : { description: metadata.description }),
      optional: metadata.optional,
      nullable: metadata.nullable,
      ...(metadata.passthrough ? { passthrough: true } : {}),
      ...(!strip && metadata.pii ? { pii: true } : {}),
      ...(!strip && metadata.secret ? { secret: true } : {}),
      ...(!strip && metadata.encrypted ? { encrypted: true } : {}),
      ...(!strip && metadata.blindIndexed ? { blindIndexed: true } : {}),
      ...(metadata.immutable ? { immutable: true } : {}),
      ...(metadata.deprecatedSunsetDate === undefined
        ? {}
        : { deprecatedSunsetDate: metadata.deprecatedSunsetDate }),
      ...(metadata.format === undefined ? {} : { format: metadata.format }),
      ...(metadata.min === undefined ? {} : { min: metadata.min }),
      ...(metadata.max === undefined ? {} : { max: metadata.max }),
      ...(metadata.pattern === undefined ? {} : { pattern: metadata.pattern }),
      ...(metadata.literalValue === undefined ? {} : { literalValue: metadata.literalValue }),
      ...(metadata.enumValues === undefined ? {} : { enumValues: [...metadata.enumValues] }),
      ...(properties === undefined ? {} : { properties }),
      ...(element === undefined ? {} : { element }),
      ...(valueSchema === undefined ? {} : { valueSchema }),
      ...(variants === undefined ? {} : { variants }),
    };
  }

  static #baseMetadata(): SchemaMetadata {
    return {
      pii: false,
      secret: false,
      encrypted: false,
      blindIndexed: false,
      immutable: false,
      passthrough: false,
      optional: false,
      nullable: false,
      hasDefault: false,
    };
  }

  static #isPlainObject(value: unknown): value is Readonly<Record<string, unknown>> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  static #compileValidator<TOutput>(
    kind: SchemaKind,
    metadata: SchemaMetadata,
  ): CompiledValidator<TOutput> {
    const compiledPattern = metadata.pattern === undefined ? null : new RegExp(metadata.pattern);
    const compiledEntries: ReadonlyArray<readonly [string, CompiledValidator<unknown>]> | null =
      metadata.shape === undefined
        ? null
        : Object.entries(metadata.shape).map(([key, field]) => [key, field.compile()]);
    const compiledElement = metadata.element === undefined ? null : metadata.element.compile();
    const compiledValueSchema =
      metadata.valueSchema === undefined ? null : metadata.valueSchema.compile();
    const compiledVariants =
      metadata.variants === undefined
        ? null
        : metadata.variants.map((variant) => variant.compile());
    const enumSet = metadata.enumValues === undefined ? null : new Set(metadata.enumValues);
    const accept = (_candidate: unknown): _candidate is TOutput => kind.length > 0;

    return (value: unknown, path = "$"): SchemaParseResult<TOutput> => {
      if (value === undefined) {
        if (metadata.hasDefault) {
          const fallback = metadata.defaultValue;
          if (accept(fallback)) {
            return ok(fallback);
          }
        }
        const undefValue: unknown = undefined;
        if (metadata.optional && accept(undefValue)) {
          return ok(undefValue);
        }
        return err([{ path, code: "required", message: `Field at "${path}" is required.` }]);
      }

      if (value === null) {
        const nullValue: unknown = null;
        if (metadata.nullable && accept(nullValue)) {
          return ok(nullValue);
        }
        return err([{ path, code: "non_nullable", message: `Field at "${path}" cannot be null.` }]);
      }

      switch (kind) {
        case "string": {
          if (typeof value !== "string") {
            return err([{ path, code: "invalid_type", message: `Expected string at "${path}".` }]);
          }
          const issues: FieldValidationIssue[] = [];
          if (metadata.min !== undefined && value.length < metadata.min) {
            issues.push({
              path,
              code: "too_small",
              message: `String at "${path}" must be at least ${metadata.min} characters.`,
            });
          }
          if (metadata.max !== undefined && value.length > metadata.max) {
            issues.push({
              path,
              code: "too_big",
              message: `String at "${path}" must be at most ${metadata.max} characters.`,
            });
          }
          if (metadata.format === "email" && !SchemaNodeEngine.#EMAIL_REGEX.test(value)) {
            issues.push({
              path,
              code: "invalid_email",
              message: `String at "${path}" must be a valid email address.`,
            });
          }
          if (metadata.format === "uuid" && !SchemaNodeEngine.#UUID_REGEX.test(value)) {
            issues.push({
              path,
              code: "invalid_uuid",
              message: `String at "${path}" must be a valid UUID.`,
            });
          }
          if (
            metadata.format === "iso-date-time" &&
            !SchemaNodeEngine.#ISO_DATE_TIME_REGEX.test(value)
          ) {
            issues.push({
              path,
              code: "invalid_iso_datetime",
              message: `String at "${path}" must be a valid ISO-8601 date-time.`,
            });
          }
          if (compiledPattern !== null && !compiledPattern.test(value)) {
            issues.push({
              path,
              code: "invalid_pattern",
              message: `String at "${path}" does not match required pattern.`,
            });
          }
          if (issues.length > 0) {
            return err(issues);
          }
          if (accept(value)) {
            return ok(value);
          }
          return err([{ path, code: "invalid_type", message: `Expected string at "${path}".` }]);
        }
        case "number":
        case "integer": {
          if (typeof value !== "number" || !Number.isFinite(value)) {
            return err([{ path, code: "invalid_type", message: `Expected number at "${path}".` }]);
          }
          const issues: FieldValidationIssue[] = [];
          if (kind === "integer" && !Number.isInteger(value)) {
            issues.push({
              path,
              code: "invalid_integer",
              message: `Number at "${path}" must be an integer.`,
            });
          }
          if (metadata.min !== undefined && value < metadata.min) {
            issues.push({
              path,
              code: "too_small",
              message: `Number at "${path}" must be at least ${metadata.min}.`,
            });
          }
          if (metadata.max !== undefined && value > metadata.max) {
            issues.push({
              path,
              code: "too_big",
              message: `Number at "${path}" must be at most ${metadata.max}.`,
            });
          }
          if (issues.length > 0) {
            return err(issues);
          }
          if (accept(value)) {
            return ok(value);
          }
          return err([{ path, code: "invalid_type", message: `Expected number at "${path}".` }]);
        }
        case "boolean": {
          if (typeof value !== "boolean") {
            return err([{ path, code: "invalid_type", message: `Expected boolean at "${path}".` }]);
          }
          if (accept(value)) {
            return ok(value);
          }
          return err([{ path, code: "invalid_type", message: `Expected boolean at "${path}".` }]);
        }
        case "literal": {
          if (value !== metadata.literalValue) {
            return err([
              {
                path,
                code: "invalid_literal",
                message: `Expected literal value "${String(metadata.literalValue)}" at "${path}".`,
              },
            ]);
          }
          if (accept(value)) {
            return ok(value);
          }
          return err([{ path, code: "invalid_literal", message: `Invalid literal at "${path}".` }]);
        }
        case "enum": {
          if (typeof value !== "string" || enumSet === null || !enumSet.has(value)) {
            return err([
              {
                path,
                code: "invalid_enum",
                message: `Expected one of [${(metadata.enumValues ?? []).join(", ")}] at "${path}".`,
              },
            ]);
          }
          if (accept(value)) {
            return ok(value);
          }
          return err([{ path, code: "invalid_enum", message: `Invalid enum value at "${path}".` }]);
        }
        case "object": {
          if (!SchemaNodeEngine.#isPlainObject(value)) {
            return err([{ path, code: "invalid_type", message: `Expected object at "${path}".` }]);
          }
          const issues: FieldValidationIssue[] = [];
          const sanitized: Record<string, unknown> = {};
          const knownKeys = new Set<string>();
          for (const [key, fieldValidator] of compiledEntries ?? []) {
            knownKeys.add(key);
            const fieldPath = path === "$" ? key : `${path}.${key}`;
            const fieldResult = fieldValidator(value[key], fieldPath);
            if (!fieldResult.ok) {
              issues.push(...fieldResult.error);
            } else if (fieldResult.value !== undefined) {
              sanitized[key] = fieldResult.value;
            }
          }
          if (metadata.passthrough) {
            for (const [rawKey, rawVal] of Object.entries(value)) {
              if (!knownKeys.has(rawKey)) {
                sanitized[rawKey] = rawVal;
              }
            }
          }
          if (issues.length > 0) {
            return err(issues);
          }
          if (accept(sanitized)) {
            return ok(sanitized);
          }
          return err([{ path, code: "invalid_type", message: `Expected object at "${path}".` }]);
        }
        case "array": {
          if (!Array.isArray(value)) {
            return err([{ path, code: "invalid_type", message: `Expected array at "${path}".` }]);
          }
          const issues: FieldValidationIssue[] = [];
          if (metadata.min !== undefined && value.length < metadata.min) {
            issues.push({
              path,
              code: "too_small",
              message: `Array at "${path}" must contain at least ${metadata.min} items.`,
            });
          }
          if (metadata.max !== undefined && value.length > metadata.max) {
            issues.push({
              path,
              code: "too_big",
              message: `Array at "${path}" must contain at most ${metadata.max} items.`,
            });
          }
          const outputItems: unknown[] = [];
          if (compiledElement !== null) {
            for (const [index, item] of value.entries()) {
              const itemResult = compiledElement(item, `${path}[${index}]`);
              if (!itemResult.ok) {
                issues.push(...itemResult.error);
              } else {
                outputItems.push(itemResult.value);
              }
            }
          }
          if (issues.length > 0) {
            return err(issues);
          }
          if (accept(outputItems)) {
            return ok(outputItems);
          }
          return err([{ path, code: "invalid_type", message: `Expected array at "${path}".` }]);
        }
        case "record": {
          if (!SchemaNodeEngine.#isPlainObject(value)) {
            return err([{ path, code: "invalid_type", message: `Expected record at "${path}".` }]);
          }
          const issues: FieldValidationIssue[] = [];
          const sanitized: Record<string, unknown> = {};
          if (compiledValueSchema !== null) {
            for (const [key, entryValue] of Object.entries(value)) {
              const entryPath = path === "$" ? key : `${path}.${key}`;
              const entryResult = compiledValueSchema(entryValue, entryPath);
              if (!entryResult.ok) {
                issues.push(...entryResult.error);
              } else {
                sanitized[key] = entryResult.value;
              }
            }
          }
          if (issues.length > 0) {
            return err(issues);
          }
          if (accept(sanitized)) {
            return ok(sanitized);
          }
          return err([{ path, code: "invalid_type", message: `Expected record at "${path}".` }]);
        }
        case "union": {
          for (const validator of compiledVariants ?? []) {
            const candidate = validator(value, path);
            if (candidate.ok && accept(candidate.value)) {
              return ok(candidate.value);
            }
          }
          return err([
            {
              path,
              code: "invalid_union",
              message: `Value at "${path}" did not match any union variant.`,
            },
          ]);
        }
      }
    };
  }

  static #createBaseNode<TOutput>(kind: SchemaKind, metadata: SchemaMetadata): SchemaNode<TOutput> {
    let cachedValidator: CompiledValidator<TOutput> | null = null;
    const compile = (): CompiledValidator<TOutput> => {
      cachedValidator ??= SchemaNodeEngine.#compileValidator<TOutput>(kind, metadata);
      return cachedValidator;
    };
    return {
      kind,
      metadata,
      compile,
      parse: (value: unknown, path?: string): SchemaParseResult<TOutput> => compile()(value, path),
      optional: (): SchemaNode<TOutput | undefined> =>
        SchemaNodeEngine.#createBaseNode<TOutput | undefined>(kind, {
          ...metadata,
          optional: true,
        }),
      nullable: (): SchemaNode<TOutput | null> =>
        SchemaNodeEngine.#createBaseNode<TOutput | null>(kind, { ...metadata, nullable: true }),
      default: (value: TOutput): SchemaNode<TOutput> =>
        SchemaNodeEngine.#createBaseNode<TOutput>(kind, {
          ...metadata,
          hasDefault: true,
          defaultValue: value,
        }),
      pii: (): SchemaNode<TOutput> =>
        SchemaNodeEngine.#createBaseNode<TOutput>(kind, { ...metadata, pii: true }),
      secret: (): SchemaNode<TOutput> =>
        SchemaNodeEngine.#createBaseNode<TOutput>(kind, { ...metadata, secret: true }),
      encrypted: (): SchemaNode<TOutput> =>
        SchemaNodeEngine.#createBaseNode<TOutput>(kind, { ...metadata, encrypted: true }),
      blindIndexed: (): SchemaNode<TOutput> =>
        SchemaNodeEngine.#createBaseNode<TOutput>(kind, { ...metadata, blindIndexed: true }),
      immutable: (): SchemaNode<TOutput> =>
        SchemaNodeEngine.#createBaseNode<TOutput>(kind, { ...metadata, immutable: true }),
      deprecated: (sunsetDate: string): SchemaNode<TOutput> =>
        SchemaNodeEngine.#createBaseNode<TOutput>(kind, {
          ...metadata,
          deprecatedSunsetDate: sunsetDate,
        }),
      describe: (description: string): SchemaNode<TOutput> =>
        SchemaNodeEngine.#createBaseNode<TOutput>(kind, { ...metadata, description }),
    };
  }

  static #createStringNode(metadata: SchemaMetadata): StringSchemaNode {
    const base = SchemaNodeEngine.#createBaseNode<string>("string", metadata);
    return {
      ...base,
      min: (length: number): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...metadata, min: length }),
      max: (length: number): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...metadata, max: length }),
      email: (): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...metadata, format: "email" }),
      uuid: (): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...metadata, format: "uuid" }),
      isoDateTime: (): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...metadata, format: "iso-date-time" }),
      pattern: (regex: RegExp): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...metadata, pattern: regex.source }),
      pii: (): StringSchemaNode => SchemaNodeEngine.#createStringNode({ ...metadata, pii: true }),
      secret: (): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...metadata, secret: true }),
      encrypted: (): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...metadata, encrypted: true }),
      blindIndexed: (): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...metadata, blindIndexed: true }),
      immutable: (): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...metadata, immutable: true }),
      deprecated: (sunsetDate: string): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...metadata, deprecatedSunsetDate: sunsetDate }),
      describe: (description: string): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...metadata, description }),
    };
  }

  static #createNumberNode(kind: "number" | "integer", metadata: SchemaMetadata): NumberSchemaNode {
    const base = SchemaNodeEngine.#createBaseNode<number>(kind, metadata);
    return {
      ...base,
      min: (value: number): NumberSchemaNode =>
        SchemaNodeEngine.#createNumberNode(kind, { ...metadata, min: value }),
      max: (value: number): NumberSchemaNode =>
        SchemaNodeEngine.#createNumberNode(kind, { ...metadata, max: value }),
      int: (): NumberSchemaNode => SchemaNodeEngine.#createNumberNode("integer", metadata),
      pii: (): NumberSchemaNode =>
        SchemaNodeEngine.#createNumberNode(kind, { ...metadata, pii: true }),
      secret: (): NumberSchemaNode =>
        SchemaNodeEngine.#createNumberNode(kind, { ...metadata, secret: true }),
      encrypted: (): NumberSchemaNode =>
        SchemaNodeEngine.#createNumberNode(kind, { ...metadata, encrypted: true }),
      blindIndexed: (): NumberSchemaNode =>
        SchemaNodeEngine.#createNumberNode(kind, { ...metadata, blindIndexed: true }),
      immutable: (): NumberSchemaNode =>
        SchemaNodeEngine.#createNumberNode(kind, { ...metadata, immutable: true }),
      deprecated: (sunsetDate: string): NumberSchemaNode =>
        SchemaNodeEngine.#createNumberNode(kind, { ...metadata, deprecatedSunsetDate: sunsetDate }),
      describe: (description: string): NumberSchemaNode =>
        SchemaNodeEngine.#createNumberNode(kind, { ...metadata, description }),
    };
  }

  static #createObjectNode<TShape extends SchemaShape>(
    shape: TShape,
    metadata: SchemaMetadata,
  ): ObjectSchemaNode<TShape> {
    const base = SchemaNodeEngine.#createBaseNode<InferObjectShape<TShape>>("object", metadata);
    return {
      ...base,
      shape,
      passthrough: (auditReason: string): ObjectSchemaNode<TShape> => {
        if (auditReason.trim().length === 0) {
          throw new TypeError("Object passthrough requires a non-empty audit justification.");
        }
        return SchemaNodeEngine.#createObjectNode(shape, { ...metadata, passthrough: true });
      },
      describe: (description: string): ObjectSchemaNode<TShape> =>
        SchemaNodeEngine.#createObjectNode(shape, { ...metadata, description }),
      deprecated: (sunsetDate: string): ObjectSchemaNode<TShape> =>
        SchemaNodeEngine.#createObjectNode(shape, {
          ...metadata,
          deprecatedSunsetDate: sunsetDate,
        }),
    };
  }

  static #createArrayNode<TElement>(metadata: SchemaMetadata): ArraySchemaNode<TElement> {
    const base = SchemaNodeEngine.#createBaseNode<readonly TElement[]>("array", metadata);
    return {
      ...base,
      min: (length: number): ArraySchemaNode<TElement> =>
        SchemaNodeEngine.#createArrayNode<TElement>({ ...metadata, min: length }),
      max: (length: number): ArraySchemaNode<TElement> =>
        SchemaNodeEngine.#createArrayNode<TElement>({ ...metadata, max: length }),
      describe: (description: string): ArraySchemaNode<TElement> =>
        SchemaNodeEngine.#createArrayNode<TElement>({ ...metadata, description }),
      deprecated: (sunsetDate: string): ArraySchemaNode<TElement> =>
        SchemaNodeEngine.#createArrayNode<TElement>({
          ...metadata,
          deprecatedSunsetDate: sunsetDate,
        }),
    };
  }
}
