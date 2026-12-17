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
import type { SchemaParseOptions } from "../types/schema_parse_options.js";
import type { SchemaParseResult } from "../types/schema_parse_result.js";
import type { SchemaRefinement } from "../types/schema_refinement.js";
import type { SchemaShape } from "../types/schema_shape.js";
import type { StringSchemaNode } from "../types/string_schema_node.js";

export class SchemaNodeEngine {
  static readonly #DEFAULT_MAX_DEPTH = 64;
  static readonly #DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
  static readonly #UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  static readonly #ISO_DATE_TIME_REGEX =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(?:Z|([+-])(\d{2}):(\d{2}))$/;
  static readonly #DAYS_IN_MONTH = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;
  static readonly #INTERNAL_COMPILERS = new WeakMap<
    AnySchemaNode,
    () => (
      value: unknown,
      path: string,
      depth: number,
      maxDepth: number,
      maxRecordKeys: number | undefined,
    ) => SchemaParseResult<unknown>
  >();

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
      enumValues: Object.freeze([...values]),
    });
  }

  static object<TShape extends SchemaShape>(shape: TShape): ObjectSchemaNode<TShape> {
    const frozenShape: TShape = Object.freeze({ ...shape });
    return SchemaNodeEngine.#createObjectNode(frozenShape, {
      ...SchemaNodeEngine.#baseMetadata(),
      shape: frozenShape,
    });
  }

  static named<TShape extends SchemaShape>(name: string, shape: TShape): ObjectSchemaNode<TShape> {
    const frozenShape: TShape = Object.freeze({ ...shape });
    return SchemaNodeEngine.#createObjectNode(frozenShape, {
      ...SchemaNodeEngine.#baseMetadata(),
      name,
      shape: frozenShape,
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
      variants: Object.freeze([...variants]),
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
      for (const key of Object.keys(metadata.shape)) {
        if (!Object.hasOwn(metadata.shape, key)) {
          continue;
        }
        const fieldNode = metadata.shape[key];
        if (fieldNode === undefined) {
          continue;
        }
        SchemaNodeEngine.#setSafeProperty(
          properties,
          key,
          SchemaNodeEngine.toIr(fieldNode, options),
        );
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
      ...(metadata.hasDefault
        ? { hasDefault: true, defaultValue: SchemaNodeEngine.#cloneValue(metadata.defaultValue) }
        : {}),
      ...(metadata.passthrough ? { passthrough: true } : {}),
      ...(metadata.passthroughAuditReason === undefined
        ? {}
        : { passthroughAuditReason: metadata.passthroughAuditReason }),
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
      ...(metadata.patternFlags === undefined ? {} : { patternFlags: metadata.patternFlags }),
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

  static #freezeMetadata(metadata: SchemaMetadata): SchemaMetadata {
    const normalized: SchemaMetadata = {
      ...metadata,
      ...(metadata.enumValues === undefined || Object.isFrozen(metadata.enumValues)
        ? {}
        : { enumValues: Object.freeze([...metadata.enumValues]) }),
      ...(metadata.variants === undefined || Object.isFrozen(metadata.variants)
        ? {}
        : { variants: Object.freeze([...metadata.variants]) }),
      ...(metadata.refinements === undefined || Object.isFrozen(metadata.refinements)
        ? {}
        : { refinements: Object.freeze([...metadata.refinements]) }),
    };
    return Object.freeze(normalized);
  }

  static #isPlainObject(value: unknown): value is Readonly<Record<string, unknown>> {
    if (typeof value !== "object" || value === null) {
      return false;
    }
    const proto: unknown = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
  }

  static #setSafeProperty(target: Record<string, unknown>, key: string, value: unknown): void {
    Object.defineProperty(target, key, {
      value,
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }

  static #assertValidBounds(
    kind: "string" | "array" | "number",
    min: number | undefined,
    max: number | undefined,
  ): void {
    if (min !== undefined) {
      if (Number.isNaN(min)) {
        throw new RangeError("Schema min bound cannot be NaN.");
      }
      if ((kind === "string" || kind === "array") && min < 0) {
        throw new RangeError(`Schema ${kind} min length cannot be negative.`);
      }
    }
    if (max !== undefined) {
      if (Number.isNaN(max)) {
        throw new RangeError("Schema max bound cannot be NaN.");
      }
      if ((kind === "string" || kind === "array") && max < 0) {
        throw new RangeError(`Schema ${kind} max length cannot be negative.`);
      }
    }
    if (min !== undefined && max !== undefined && min > max) {
      throw new RangeError(`Schema min bound (${min}) cannot exceed max bound (${max}).`);
    }
  }

  static #resolveMaxDepth(option: number | undefined, fallback: number): number {
    if (option === undefined) {
      return fallback;
    }
    if (!Number.isFinite(option) || !Number.isInteger(option) || option < 0) {
      throw new RangeError("maxDepth must be a non-negative finite integer.");
    }
    return option;
  }

  static #resolveMaxRecordKeys(
    option: number | undefined,
    fallback: number | undefined,
  ): number | undefined {
    if (option === undefined) {
      return fallback;
    }
    if (!Number.isFinite(option) || !Number.isInteger(option) || option < 0) {
      throw new RangeError("maxRecordKeys must be a non-negative finite integer.");
    }
    return option;
  }

  static #cloneValue(value: unknown, seen = new WeakMap<object, unknown>()): unknown {
    if (value === null || typeof value !== "object") {
      return value;
    }
    const existing = seen.get(value);
    if (existing !== undefined) {
      return existing;
    }
    if (value instanceof Date) {
      return new Date(value);
    }
    if (value instanceof Uint8Array) {
      return new Uint8Array(value);
    }
    if (Array.isArray(value)) {
      const copy: unknown[] = [];
      seen.set(value, copy);
      for (const item of value) {
        copy.push(SchemaNodeEngine.#cloneValue(item, seen));
      }
      return copy;
    }
    if (SchemaNodeEngine.#isPlainObject(value)) {
      const copy: Record<string, unknown> = {};
      seen.set(value, copy);
      for (const key of Object.keys(value)) {
        if (Object.hasOwn(value, key)) {
          SchemaNodeEngine.#setSafeProperty(
            copy,
            key,
            SchemaNodeEngine.#cloneValue(value[key], seen),
          );
        }
      }
      return copy;
    }
    return value;
  }

  static #isLocalEmailChar(code: number): boolean {
    if ((code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122)) {
      return true;
    }
    switch (code) {
      case 33: // !
      case 35: // #
      case 36: // $
      case 37: // %
      case 38: // &
      case 39: // '
      case 42: // *
      case 43: // +
      case 45: // -
      case 47: // /
      case 61: // =
      case 63: // ?
      case 94: // ^
      case 95: // _
      case 96: // `
      case 123: // {
      case 124: // |
      case 125: // }
      case 126: {
        // ~
        return true;
      }
      default: {
        return false;
      }
    }
  }

  static #isAsciiAlpha(code: number): boolean {
    return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
  }

  static #isAsciiDigit(code: number): boolean {
    return code >= 48 && code <= 57;
  }

  static #isValidEmail(value: string): boolean {
    const len = value.length;
    if (len < 6 || len > 254) {
      return false;
    }
    const atIndex = value.indexOf("@");
    if (atIndex <= 0 || atIndex > 64 || atIndex !== value.lastIndexOf("@")) {
      return false;
    }
    if (value.charCodeAt(0) === 46 || value.charCodeAt(atIndex - 1) === 46) {
      return false;
    }
    let prevDot = false;
    for (let i = 0; i < atIndex; i += 1) {
      const code = value.charCodeAt(i);
      if (code === 46) {
        if (prevDot) {
          return false;
        }
        prevDot = true;
      } else {
        if (!SchemaNodeEngine.#isLocalEmailChar(code)) {
          return false;
        }
        prevDot = false;
      }
    }

    const domainStart = atIndex + 1;
    const domainLen = len - domainStart;
    if (domainLen < 4 || domainLen > 253) {
      return false;
    }
    if (value.charCodeAt(domainStart) === 46 || value.charCodeAt(len - 1) === 46) {
      return false;
    }

    let labelStart = domainStart;
    let labelCount = 0;
    let lastLabelStart = domainStart;
    let lastLabelEnd = len;

    for (let i = domainStart; i <= len; i += 1) {
      const isDot = i === len || value.charCodeAt(i) === 46;
      if (isDot) {
        const labelLen = i - labelStart;
        if (labelLen < 1 || labelLen > 63) {
          return false;
        }
        if (value.charCodeAt(labelStart) === 45 || value.charCodeAt(i - 1) === 45) {
          return false;
        }
        labelCount += 1;
        lastLabelStart = labelStart;
        lastLabelEnd = i;
        labelStart = i + 1;
      } else {
        const code = value.charCodeAt(i);
        if (
          !SchemaNodeEngine.#isAsciiAlpha(code) &&
          !SchemaNodeEngine.#isAsciiDigit(code) &&
          code !== 45
        ) {
          return false;
        }
      }
    }

    if (labelCount < 2) {
      return false;
    }

    const tldLen = lastLabelEnd - lastLabelStart;
    if (tldLen < 2) {
      return false;
    }
    let allAlpha = true;
    for (let i = lastLabelStart; i < lastLabelEnd; i += 1) {
      if (!SchemaNodeEngine.#isAsciiAlpha(value.charCodeAt(i))) {
        allAlpha = false;
        break;
      }
    }
    if (allAlpha) {
      return true;
    }
    const tld = value.slice(lastLabelStart, lastLabelEnd).toLowerCase();
    return tld.startsWith("xn--") && tld.length >= 6;
  }

  static #isValidIsoDateTime(value: string): boolean {
    if (value.length < 20 || value.length > 35) {
      return false;
    }
    const match = SchemaNodeEngine.#ISO_DATE_TIME_REGEX.exec(value);
    if (match === null) {
      return false;
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    const second = Number(match[6]);

    if (month < 1 || month > 12) {
      return false;
    }
    let maxDay: number = SchemaNodeEngine.#DAYS_IN_MONTH[month] ?? 0;
    if (month === 2 && ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0)) {
      maxDay = 29;
    }
    if (day < 1 || day > maxDay) {
      return false;
    }
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 60) {
      return false;
    }
    if (match[7] !== undefined) {
      const tzHour = Number(match[8]);
      const tzMinute = Number(match[9]);
      if (tzHour < 0 || tzHour > 23 || tzMinute < 0 || tzMinute > 59) {
        return false;
      }
    }
    return true;
  }

  static #resolveChildInternal(
    child: AnySchemaNode,
  ): (
    value: unknown,
    path: string,
    depth: number,
    maxDepth: number,
    maxRecordKeys: number | undefined,
  ) => SchemaParseResult<unknown> {
    const internalFactory = SchemaNodeEngine.#INTERNAL_COMPILERS.get(child);
    if (internalFactory !== undefined) {
      return internalFactory();
    }
    const compiled = child.compile();
    return (
      value: unknown,
      path: string,
      depth: number,
      maxDepth: number,
      maxRecordKeys: number | undefined,
    ): SchemaParseResult<unknown> => {
      if (depth > maxDepth) {
        return err([
          {
            path,
            code: "max_depth_exceeded",
            message: `Maximum nesting depth of ${maxDepth} exceeded at "${path}".`,
          },
        ]);
      }
      return compiled(value, path, {
        maxDepth: maxDepth - depth,
        ...(maxRecordKeys === undefined ? {} : { maxRecordKeys }),
      });
    };
  }

  static #runRefinements(
    value: unknown,
    path: string,
    refinements: readonly SchemaRefinement[],
    mode: "value" | "undefined" | "null",
  ): readonly FieldValidationIssue[] | null {
    let issues: FieldValidationIssue[] | null = null;
    for (const refinement of refinements) {
      if (mode === "undefined" && refinement.runOnUndefined !== true) {
        continue;
      }
      if (mode === "null" && refinement.runOnNull !== true) {
        continue;
      }
      if (!refinement.predicate(value)) {
        issues ??= [];
        issues.push({
          path,
          code: refinement.code ?? "custom_refinement",
          message: refinement.message ?? `Value at "${path}" failed validation refinement.`,
        });
      }
    }
    return issues;
  }

  static #compileInternal<TOutput>(
    kind: SchemaKind,
    metadata: SchemaMetadata,
  ): (
    value: unknown,
    path: string,
    depth: number,
    maxDepth: number,
    maxRecordKeys: number | undefined,
  ) => SchemaParseResult<TOutput> {
    const compiledPattern =
      metadata.pattern === undefined ? null : new RegExp(metadata.pattern, metadata.patternFlags);
    const compiledEntries: ReadonlyArray<
      readonly [
        string,
        (
          value: unknown,
          path: string,
          depth: number,
          maxDepth: number,
          maxRecordKeys: number | undefined,
        ) => SchemaParseResult<unknown>,
        boolean,
      ]
    > | null =
      metadata.shape === undefined
        ? null
        : Object.entries(metadata.shape).map(([key, field]) => [
            key,
            SchemaNodeEngine.#resolveChildInternal(field),
            SchemaNodeEngine.#DANGEROUS_KEYS.has(key),
          ]);
    const knownKeys =
      metadata.passthrough && compiledEntries !== null
        ? new Set(compiledEntries.map(([key]) => key))
        : null;
    const compiledElement =
      metadata.element === undefined
        ? null
        : SchemaNodeEngine.#resolveChildInternal(metadata.element);
    const compiledValueSchema =
      metadata.valueSchema === undefined
        ? null
        : SchemaNodeEngine.#resolveChildInternal(metadata.valueSchema);
    const compiledVariants =
      metadata.variants === undefined
        ? null
        : metadata.variants.map((variant) => SchemaNodeEngine.#resolveChildInternal(variant));
    const enumSet = metadata.enumValues === undefined ? null : new Set(metadata.enumValues);
    const refinements =
      metadata.refinements !== undefined && metadata.refinements.length > 0
        ? metadata.refinements
        : null;
    const shouldTrim = metadata.trim === true;
    const accept = (_candidate: unknown): _candidate is TOutput => kind.length > 0;

    return (
      value: unknown,
      path: string,
      depth: number,
      maxDepth: number,
      maxRecordKeys: number | undefined,
    ): SchemaParseResult<TOutput> => {
      if (depth > maxDepth) {
        return err([
          {
            path,
            code: "max_depth_exceeded",
            message: `Maximum nesting depth of ${maxDepth} exceeded at "${path}".`,
          },
        ]);
      }

      if (value === undefined) {
        if (metadata.hasDefault) {
          const fallback =
            typeof metadata.defaultValue === "object" && metadata.defaultValue !== null
              ? SchemaNodeEngine.#cloneValue(metadata.defaultValue)
              : metadata.defaultValue;
          if (refinements !== null) {
            const refIssues = SchemaNodeEngine.#runRefinements(
              fallback,
              path,
              refinements,
              "value",
            );
            if (refIssues !== null) {
              return err(refIssues);
            }
          }
          if (accept(fallback)) {
            return ok(fallback);
          }
        }
        const undefValue: unknown = undefined;
        if (metadata.optional && accept(undefValue)) {
          if (refinements !== null) {
            const refIssues = SchemaNodeEngine.#runRefinements(
              undefValue,
              path,
              refinements,
              "undefined",
            );
            if (refIssues !== null) {
              return err(refIssues);
            }
          }
          return ok(undefValue);
        }
        return err([{ path, code: "required", message: `Field at "${path}" is required.` }]);
      }

      if (value === null) {
        const nullValue: unknown = null;
        if (metadata.nullable && accept(nullValue)) {
          if (refinements !== null) {
            const refIssues = SchemaNodeEngine.#runRefinements(
              nullValue,
              path,
              refinements,
              "null",
            );
            if (refIssues !== null) {
              return err(refIssues);
            }
          }
          return ok(nullValue);
        }
        return err([{ path, code: "non_nullable", message: `Field at "${path}" cannot be null.` }]);
      }

      let resolvedValue: unknown;

      switch (kind) {
        case "string": {
          if (typeof value !== "string") {
            return err([{ path, code: "invalid_type", message: `Expected string at "${path}".` }]);
          }
          const str = shouldTrim ? value.trim() : value;
          if (metadata.max !== undefined && str.length > metadata.max) {
            return err([
              {
                path,
                code: "too_big",
                message: `String at "${path}" must be at most ${metadata.max} characters.`,
              },
            ]);
          }
          let issues: FieldValidationIssue[] | null = null;
          if (metadata.min !== undefined && str.length < metadata.min) {
            issues ??= [];
            issues.push({
              path,
              code: "too_small",
              message: `String at "${path}" must be at least ${metadata.min} characters.`,
            });
          }
          if (metadata.format === "email" && !SchemaNodeEngine.#isValidEmail(str)) {
            issues ??= [];
            issues.push({
              path,
              code: "invalid_email",
              message: `String at "${path}" must be a valid email address.`,
            });
          }
          if (
            metadata.format === "uuid" &&
            (str.length !== 36 || !SchemaNodeEngine.#UUID_REGEX.test(str))
          ) {
            issues ??= [];
            issues.push({
              path,
              code: "invalid_uuid",
              message: `String at "${path}" must be a valid UUID.`,
            });
          }
          if (metadata.format === "iso-date-time" && !SchemaNodeEngine.#isValidIsoDateTime(str)) {
            issues ??= [];
            issues.push({
              path,
              code: "invalid_iso_datetime",
              message: `String at "${path}" must be a valid ISO-8601 date-time.`,
            });
          }
          if (compiledPattern !== null) {
            compiledPattern.lastIndex = 0;
            if (!compiledPattern.test(str)) {
              issues ??= [];
              issues.push({
                path,
                code: "invalid_pattern",
                message: `String at "${path}" does not match required pattern.`,
              });
            }
          }
          if (issues !== null) {
            return err(issues);
          }
          resolvedValue = str;
          break;
        }
        case "number":
        case "integer": {
          if (typeof value !== "number" || !Number.isFinite(value)) {
            return err([{ path, code: "invalid_type", message: `Expected number at "${path}".` }]);
          }
          let issues: FieldValidationIssue[] | null = null;
          if (kind === "integer" && !Number.isSafeInteger(value)) {
            issues ??= [];
            issues.push({
              path,
              code: "invalid_integer",
              message: `Number at "${path}" must be a safe integer.`,
            });
          }
          if (metadata.min !== undefined && value < metadata.min) {
            issues ??= [];
            issues.push({
              path,
              code: "too_small",
              message: `Number at "${path}" must be at least ${metadata.min}.`,
            });
          }
          if (metadata.max !== undefined && value > metadata.max) {
            issues ??= [];
            issues.push({
              path,
              code: "too_big",
              message: `Number at "${path}" must be at most ${metadata.max}.`,
            });
          }
          if (issues !== null) {
            return err(issues);
          }
          resolvedValue = value;
          break;
        }
        case "boolean": {
          if (typeof value !== "boolean") {
            return err([{ path, code: "invalid_type", message: `Expected boolean at "${path}".` }]);
          }
          resolvedValue = value;
          break;
        }
        case "literal": {
          if (value !== metadata.literalValue && !Object.is(value, metadata.literalValue)) {
            return err([
              {
                path,
                code: "invalid_literal",
                message: `Expected literal value "${String(metadata.literalValue)}" at "${path}".`,
              },
            ]);
          }
          resolvedValue = value;
          break;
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
          resolvedValue = value;
          break;
        }
        case "object": {
          if (!SchemaNodeEngine.#isPlainObject(value)) {
            return err([{ path, code: "invalid_type", message: `Expected object at "${path}".` }]);
          }
          let issues: FieldValidationIssue[] | null = null;
          const sanitized: Record<string, unknown> = {};
          const nextDepth = depth + 1;
          const isRoot = path === "$";
          if (compiledEntries !== null) {
            for (const entry of compiledEntries) {
              const key = entry[0];
              const fieldValidator = entry[1];
              const isDangerous = entry[2];
              const fieldPath = isRoot ? key : `${path}.${key}`;
              const rawField = Object.hasOwn(value, key) ? value[key] : undefined;
              const fieldResult = fieldValidator(
                rawField,
                fieldPath,
                nextDepth,
                maxDepth,
                maxRecordKeys,
              );
              if (!fieldResult.ok) {
                issues ??= [];
                issues.push(...fieldResult.error);
              } else if (fieldResult.value !== undefined) {
                if (isDangerous) {
                  Object.defineProperty(sanitized, key, {
                    value: fieldResult.value,
                    enumerable: true,
                    writable: true,
                    configurable: true,
                  });
                } else {
                  sanitized[key] = fieldResult.value;
                }
              }
            }
          }
          if (metadata.passthrough) {
            for (const rawKey of Object.keys(value)) {
              if (SchemaNodeEngine.#DANGEROUS_KEYS.has(rawKey) || knownKeys?.has(rawKey) === true) {
                continue;
              }
              if (Object.hasOwn(value, rawKey)) {
                sanitized[rawKey] = value[rawKey];
              }
            }
          }
          if (issues !== null) {
            return err(issues);
          }
          resolvedValue = sanitized;
          break;
        }
        case "array": {
          if (!Array.isArray(value)) {
            return err([{ path, code: "invalid_type", message: `Expected array at "${path}".` }]);
          }
          if (metadata.max !== undefined && value.length > metadata.max) {
            return err([
              {
                path,
                code: "too_big",
                message: `Array at "${path}" must contain at most ${metadata.max} items.`,
              },
            ]);
          }
          let issues: FieldValidationIssue[] | null = null;
          if (metadata.min !== undefined && value.length < metadata.min) {
            issues ??= [];
            issues.push({
              path,
              code: "too_small",
              message: `Array at "${path}" must contain at least ${metadata.min} items.`,
            });
          }
          const len = value.length;
          const outputItems: unknown[] = [];
          if (compiledElement !== null) {
            const nextDepth = depth + 1;
            for (let index = 0; index < len; index += 1) {
              const itemResult = compiledElement(
                value[index],
                `${path}[${index}]`,
                nextDepth,
                maxDepth,
                maxRecordKeys,
              );
              if (!itemResult.ok) {
                issues ??= [];
                issues.push(...itemResult.error);
              } else {
                outputItems.push(itemResult.value);
              }
            }
          }
          if (issues !== null) {
            return err(issues);
          }
          resolvedValue = outputItems;
          break;
        }
        case "record": {
          if (!SchemaNodeEngine.#isPlainObject(value)) {
            return err([{ path, code: "invalid_type", message: `Expected record at "${path}".` }]);
          }
          const keys = Object.keys(value);
          if (maxRecordKeys !== undefined && keys.length > maxRecordKeys) {
            return err([
              {
                path,
                code: "too_big",
                message: `Record at "${path}" must contain at most ${maxRecordKeys} keys.`,
              },
            ]);
          }
          let issues: FieldValidationIssue[] | null = null;
          const sanitized: Record<string, unknown> = {};
          const nextDepth = depth + 1;
          const isRoot = path === "$";
          if (compiledValueSchema !== null) {
            for (const key of keys) {
              if (SchemaNodeEngine.#DANGEROUS_KEYS.has(key) || !Object.hasOwn(value, key)) {
                continue;
              }
              const entryPath = isRoot ? key : `${path}.${key}`;
              const entryResult = compiledValueSchema(
                value[key],
                entryPath,
                nextDepth,
                maxDepth,
                maxRecordKeys,
              );
              if (!entryResult.ok) {
                issues ??= [];
                issues.push(...entryResult.error);
              } else if (entryResult.value !== undefined) {
                sanitized[key] = entryResult.value;
              }
            }
          }
          if (issues !== null) {
            return err(issues);
          }
          resolvedValue = sanitized;
          break;
        }
        case "union": {
          let matched = false;
          if (compiledVariants !== null) {
            for (const validator of compiledVariants) {
              const candidate = validator(value, path, depth, maxDepth, maxRecordKeys);
              if (candidate.ok) {
                resolvedValue = candidate.value;
                matched = true;
                break;
              }
            }
          }
          if (!matched) {
            return err([
              {
                path,
                code: "invalid_union",
                message: `Value at "${path}" did not match any union variant.`,
              },
            ]);
          }
          break;
        }
      }

      if (refinements !== null) {
        const refIssues = SchemaNodeEngine.#runRefinements(
          resolvedValue,
          path,
          refinements,
          "value",
        );
        if (refIssues !== null) {
          return err(refIssues);
        }
      }

      if (accept(resolvedValue)) {
        return ok(resolvedValue);
      }
      return err([{ path, code: "invalid_type", message: `Invalid value at "${path}".` }]);
    };
  }

  static #appendRefinement(
    metadata: SchemaMetadata,
    predicate: (candidate: unknown) => boolean,
    message: string | undefined,
    code: string | undefined,
  ): readonly SchemaRefinement[] {
    const entry: SchemaRefinement = {
      predicate,
      ...(message === undefined ? {} : { message }),
      ...(code === undefined ? {} : { code }),
      ...(metadata.optional ? { runOnUndefined: true } : {}),
      ...(metadata.nullable ? { runOnNull: true } : {}),
    };
    return Object.freeze([...(metadata.refinements ?? []), entry]);
  }

  static #createBaseNode<TOutput>(kind: SchemaKind, metadata: SchemaMetadata): SchemaNode<TOutput> {
    const frozenMetadata = SchemaNodeEngine.#freezeMetadata(metadata);
    let cachedInternal:
      | ((
          value: unknown,
          path: string,
          depth: number,
          maxDepth: number,
          maxRecordKeys: number | undefined,
        ) => SchemaParseResult<TOutput>)
      | null = null;
    let cachedDefaultValidator: CompiledValidator<TOutput> | null = null;

    const getInternal = (): ((
      value: unknown,
      path: string,
      depth: number,
      maxDepth: number,
      maxRecordKeys: number | undefined,
    ) => SchemaParseResult<TOutput>) => {
      cachedInternal ??= SchemaNodeEngine.#compileInternal<TOutput>(kind, frozenMetadata);
      return cachedInternal;
    };

    const compile = (options?: SchemaParseOptions): CompiledValidator<TOutput> => {
      if (options === undefined) {
        cachedDefaultValidator ??= (
          value: unknown,
          path = "$",
          runtimeOptions?: SchemaParseOptions,
        ): SchemaParseResult<TOutput> => {
          const internal = getInternal();
          if (runtimeOptions === undefined) {
            return internal(value, path, 0, SchemaNodeEngine.#DEFAULT_MAX_DEPTH, undefined);
          }
          const maxDepth = SchemaNodeEngine.#resolveMaxDepth(
            runtimeOptions.maxDepth,
            SchemaNodeEngine.#DEFAULT_MAX_DEPTH,
          );
          const maxRecordKeys = SchemaNodeEngine.#resolveMaxRecordKeys(
            runtimeOptions.maxRecordKeys,
            undefined,
          );
          return internal(value, path, 0, maxDepth, maxRecordKeys);
        };
        return cachedDefaultValidator;
      }

      const defaultMaxDepth = SchemaNodeEngine.#resolveMaxDepth(
        options.maxDepth,
        SchemaNodeEngine.#DEFAULT_MAX_DEPTH,
      );
      const defaultMaxRecordKeys = SchemaNodeEngine.#resolveMaxRecordKeys(
        options.maxRecordKeys,
        undefined,
      );
      const internal = getInternal();
      return (
        value: unknown,
        path = "$",
        runtimeOptions?: SchemaParseOptions,
      ): SchemaParseResult<TOutput> => {
        if (runtimeOptions === undefined) {
          return internal(value, path, 0, defaultMaxDepth, defaultMaxRecordKeys);
        }
        const maxDepth = SchemaNodeEngine.#resolveMaxDepth(
          runtimeOptions.maxDepth,
          defaultMaxDepth,
        );
        const maxRecordKeys = SchemaNodeEngine.#resolveMaxRecordKeys(
          runtimeOptions.maxRecordKeys,
          defaultMaxRecordKeys,
        );
        return internal(value, path, 0, maxDepth, maxRecordKeys);
      };
    };

    const node: SchemaNode<TOutput> = {
      kind,
      metadata: frozenMetadata,
      compile,
      parse: (
        value: unknown,
        path?: string,
        options?: SchemaParseOptions,
      ): SchemaParseResult<TOutput> => compile()(value, path, options),
      optional: (): SchemaNode<TOutput | undefined> =>
        SchemaNodeEngine.#createBaseNode<TOutput | undefined>(kind, {
          ...frozenMetadata,
          optional: true,
        }),
      nullable: (): SchemaNode<TOutput | null> =>
        SchemaNodeEngine.#createBaseNode<TOutput | null>(kind, {
          ...frozenMetadata,
          nullable: true,
        }),
      default: (value: TOutput): SchemaNode<TOutput> => {
        const validation = compile()(value, "$");
        if (!validation.ok) {
          throw new TypeError(
            `Invalid default value: ${validation.error.map((issue) => issue.message).join("; ")}`,
          );
        }
        return SchemaNodeEngine.#createBaseNode<TOutput>(kind, {
          ...frozenMetadata,
          hasDefault: true,
          defaultValue: SchemaNodeEngine.#cloneValue(validation.value),
        });
      },
      pii: (): SchemaNode<TOutput> =>
        SchemaNodeEngine.#createBaseNode<TOutput>(kind, { ...frozenMetadata, pii: true }),
      secret: (): SchemaNode<TOutput> =>
        SchemaNodeEngine.#createBaseNode<TOutput>(kind, { ...frozenMetadata, secret: true }),
      encrypted: (): SchemaNode<TOutput> =>
        SchemaNodeEngine.#createBaseNode<TOutput>(kind, { ...frozenMetadata, encrypted: true }),
      blindIndexed: (): SchemaNode<TOutput> =>
        SchemaNodeEngine.#createBaseNode<TOutput>(kind, { ...frozenMetadata, blindIndexed: true }),
      immutable: (): SchemaNode<TOutput> =>
        SchemaNodeEngine.#createBaseNode<TOutput>(kind, { ...frozenMetadata, immutable: true }),
      deprecated: (sunsetDate: string): SchemaNode<TOutput> =>
        SchemaNodeEngine.#createBaseNode<TOutput>(kind, {
          ...frozenMetadata,
          deprecatedSunsetDate: sunsetDate,
        }),
      describe: (description: string): SchemaNode<TOutput> =>
        SchemaNodeEngine.#createBaseNode<TOutput>(kind, { ...frozenMetadata, description }),
      refine: (
        predicate: (value: TOutput) => boolean,
        message?: string,
        code?: string,
      ): SchemaNode<TOutput> => {
        const accept = (_candidate: unknown): _candidate is TOutput => kind.length > 0;
        return SchemaNodeEngine.#createBaseNode<TOutput>(kind, {
          ...frozenMetadata,
          refinements: SchemaNodeEngine.#appendRefinement(
            frozenMetadata,
            (candidate: unknown): boolean => (accept(candidate) ? predicate(candidate) : false),
            message,
            code,
          ),
        });
      },
    };

    SchemaNodeEngine.#INTERNAL_COMPILERS.set(node, getInternal);
    return node;
  }

  static #registerSpecializedInternal(specialized: AnySchemaNode, base: AnySchemaNode): void {
    const internalFactory = SchemaNodeEngine.#INTERNAL_COMPILERS.get(base);
    if (internalFactory !== undefined) {
      SchemaNodeEngine.#INTERNAL_COMPILERS.set(specialized, internalFactory);
    }
  }

  static #createStringNode(metadata: SchemaMetadata): StringSchemaNode {
    const base = SchemaNodeEngine.#createBaseNode<string>("string", metadata);
    const frozenMetadata = base.metadata;
    const node: StringSchemaNode = {
      ...base,
      min: (length: number): StringSchemaNode => {
        SchemaNodeEngine.#assertValidBounds("string", length, frozenMetadata.max);
        return SchemaNodeEngine.#createStringNode({ ...frozenMetadata, min: length });
      },
      max: (length: number): StringSchemaNode => {
        SchemaNodeEngine.#assertValidBounds("string", frozenMetadata.min, length);
        return SchemaNodeEngine.#createStringNode({ ...frozenMetadata, max: length });
      },
      trim: (): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...frozenMetadata, trim: true }),
      email: (): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...frozenMetadata, format: "email" }),
      uuid: (): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...frozenMetadata, format: "uuid" }),
      isoDateTime: (): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...frozenMetadata, format: "iso-date-time" }),
      pattern: (regex: RegExp): StringSchemaNode => {
        const { patternFlags: _previousFlags, ...rest } = frozenMetadata;
        return SchemaNodeEngine.#createStringNode({
          ...rest,
          pattern: regex.source,
          ...(regex.flags.length > 0 ? { patternFlags: regex.flags } : {}),
        });
      },
      pii: (): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...frozenMetadata, pii: true }),
      secret: (): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...frozenMetadata, secret: true }),
      encrypted: (): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...frozenMetadata, encrypted: true }),
      blindIndexed: (): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...frozenMetadata, blindIndexed: true }),
      immutable: (): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...frozenMetadata, immutable: true }),
      deprecated: (sunsetDate: string): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...frozenMetadata, deprecatedSunsetDate: sunsetDate }),
      describe: (description: string): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode({ ...frozenMetadata, description }),
      refine: (
        predicate: (value: string) => boolean,
        message?: string,
        code?: string,
      ): StringSchemaNode =>
        SchemaNodeEngine.#createStringNode(base.refine(predicate, message, code).metadata),
    };
    SchemaNodeEngine.#registerSpecializedInternal(node, base);
    return node;
  }

  static #createNumberNode(kind: "number" | "integer", metadata: SchemaMetadata): NumberSchemaNode {
    const base = SchemaNodeEngine.#createBaseNode<number>(kind, metadata);
    const frozenMetadata = base.metadata;
    const node: NumberSchemaNode = {
      ...base,
      min: (value: number): NumberSchemaNode => {
        SchemaNodeEngine.#assertValidBounds("number", value, frozenMetadata.max);
        return SchemaNodeEngine.#createNumberNode(kind, { ...frozenMetadata, min: value });
      },
      max: (value: number): NumberSchemaNode => {
        SchemaNodeEngine.#assertValidBounds("number", frozenMetadata.min, value);
        return SchemaNodeEngine.#createNumberNode(kind, { ...frozenMetadata, max: value });
      },
      int: (): NumberSchemaNode => SchemaNodeEngine.#createNumberNode("integer", frozenMetadata),
      pii: (): NumberSchemaNode =>
        SchemaNodeEngine.#createNumberNode(kind, { ...frozenMetadata, pii: true }),
      secret: (): NumberSchemaNode =>
        SchemaNodeEngine.#createNumberNode(kind, { ...frozenMetadata, secret: true }),
      encrypted: (): NumberSchemaNode =>
        SchemaNodeEngine.#createNumberNode(kind, { ...frozenMetadata, encrypted: true }),
      blindIndexed: (): NumberSchemaNode =>
        SchemaNodeEngine.#createNumberNode(kind, { ...frozenMetadata, blindIndexed: true }),
      immutable: (): NumberSchemaNode =>
        SchemaNodeEngine.#createNumberNode(kind, { ...frozenMetadata, immutable: true }),
      deprecated: (sunsetDate: string): NumberSchemaNode =>
        SchemaNodeEngine.#createNumberNode(kind, {
          ...frozenMetadata,
          deprecatedSunsetDate: sunsetDate,
        }),
      describe: (description: string): NumberSchemaNode =>
        SchemaNodeEngine.#createNumberNode(kind, { ...frozenMetadata, description }),
      refine: (
        predicate: (value: number) => boolean,
        message?: string,
        code?: string,
      ): NumberSchemaNode =>
        SchemaNodeEngine.#createNumberNode(kind, base.refine(predicate, message, code).metadata),
    };
    SchemaNodeEngine.#registerSpecializedInternal(node, base);
    return node;
  }

  static #createObjectNode<TShape extends SchemaShape>(
    shape: TShape,
    metadata: SchemaMetadata,
  ): ObjectSchemaNode<TShape> {
    const frozenShape: TShape = Object.isFrozen(shape) ? shape : Object.freeze({ ...shape });
    const base = SchemaNodeEngine.#createBaseNode<InferObjectShape<TShape>>("object", {
      ...metadata,
      shape: frozenShape,
    });
    const frozenMetadata = base.metadata;
    const node: ObjectSchemaNode<TShape> = {
      ...base,
      shape: frozenShape,
      passthrough: (auditReason: string): ObjectSchemaNode<TShape> => {
        if (auditReason.trim().length === 0) {
          throw new TypeError("Object passthrough requires a non-empty audit justification.");
        }
        return SchemaNodeEngine.#createObjectNode(frozenShape, {
          ...frozenMetadata,
          passthrough: true,
          passthroughAuditReason: auditReason,
        });
      },
      pii: (): ObjectSchemaNode<TShape> =>
        SchemaNodeEngine.#createObjectNode(frozenShape, { ...frozenMetadata, pii: true }),
      secret: (): ObjectSchemaNode<TShape> =>
        SchemaNodeEngine.#createObjectNode(frozenShape, { ...frozenMetadata, secret: true }),
      encrypted: (): ObjectSchemaNode<TShape> =>
        SchemaNodeEngine.#createObjectNode(frozenShape, { ...frozenMetadata, encrypted: true }),
      blindIndexed: (): ObjectSchemaNode<TShape> =>
        SchemaNodeEngine.#createObjectNode(frozenShape, { ...frozenMetadata, blindIndexed: true }),
      immutable: (): ObjectSchemaNode<TShape> =>
        SchemaNodeEngine.#createObjectNode(frozenShape, { ...frozenMetadata, immutable: true }),
      describe: (description: string): ObjectSchemaNode<TShape> =>
        SchemaNodeEngine.#createObjectNode(frozenShape, { ...frozenMetadata, description }),
      deprecated: (sunsetDate: string): ObjectSchemaNode<TShape> =>
        SchemaNodeEngine.#createObjectNode(frozenShape, {
          ...frozenMetadata,
          deprecatedSunsetDate: sunsetDate,
        }),
      refine: (
        predicate: (value: InferObjectShape<TShape>) => boolean,
        message?: string,
        code?: string,
      ): ObjectSchemaNode<TShape> =>
        SchemaNodeEngine.#createObjectNode(
          frozenShape,
          base.refine(predicate, message, code).metadata,
        ),
    };
    SchemaNodeEngine.#registerSpecializedInternal(node, base);
    return node;
  }

  static #createArrayNode<TElement>(metadata: SchemaMetadata): ArraySchemaNode<TElement> {
    const base = SchemaNodeEngine.#createBaseNode<readonly TElement[]>("array", metadata);
    const frozenMetadata = base.metadata;
    const node: ArraySchemaNode<TElement> = {
      ...base,
      min: (length: number): ArraySchemaNode<TElement> => {
        SchemaNodeEngine.#assertValidBounds("array", length, frozenMetadata.max);
        return SchemaNodeEngine.#createArrayNode<TElement>({ ...frozenMetadata, min: length });
      },
      max: (length: number): ArraySchemaNode<TElement> => {
        SchemaNodeEngine.#assertValidBounds("array", frozenMetadata.min, length);
        return SchemaNodeEngine.#createArrayNode<TElement>({ ...frozenMetadata, max: length });
      },
      pii: (): ArraySchemaNode<TElement> =>
        SchemaNodeEngine.#createArrayNode<TElement>({ ...frozenMetadata, pii: true }),
      secret: (): ArraySchemaNode<TElement> =>
        SchemaNodeEngine.#createArrayNode<TElement>({ ...frozenMetadata, secret: true }),
      encrypted: (): ArraySchemaNode<TElement> =>
        SchemaNodeEngine.#createArrayNode<TElement>({ ...frozenMetadata, encrypted: true }),
      blindIndexed: (): ArraySchemaNode<TElement> =>
        SchemaNodeEngine.#createArrayNode<TElement>({ ...frozenMetadata, blindIndexed: true }),
      immutable: (): ArraySchemaNode<TElement> =>
        SchemaNodeEngine.#createArrayNode<TElement>({ ...frozenMetadata, immutable: true }),
      describe: (description: string): ArraySchemaNode<TElement> =>
        SchemaNodeEngine.#createArrayNode<TElement>({ ...frozenMetadata, description }),
      deprecated: (sunsetDate: string): ArraySchemaNode<TElement> =>
        SchemaNodeEngine.#createArrayNode<TElement>({
          ...frozenMetadata,
          deprecatedSunsetDate: sunsetDate,
        }),
      refine: (
        predicate: (value: readonly TElement[]) => boolean,
        message?: string,
        code?: string,
      ): ArraySchemaNode<TElement> =>
        SchemaNodeEngine.#createArrayNode<TElement>(base.refine(predicate, message, code).metadata),
    };
    SchemaNodeEngine.#registerSpecializedInternal(node, base);
    return node;
  }
}
