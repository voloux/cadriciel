import type { AnySchemaNode } from "../../schema-engine/index.js";
import type { RedactionOptions } from "../types/redaction_options.js";

export class SchemaRedactor {
  static readonly #DEFAULT_MAX_DEPTH = 32;
  static readonly #FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
    "__proto__",
    "constructor",
    "prototype",
  ]);
  static readonly #PEM_PGP_BLOCK_REGEX =
    /-----BEGIN [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----/g;
  static readonly #PEM_PGP_HEADER_REGEX = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----/g;
  static readonly #BEARER_JWT_REGEX = /Bearer\s+[A-Za-z0-9_-]{12,}(?:\.[A-Za-z0-9_-]{8,}){0,2}/gi;
  static readonly #BASIC_AUTH_REGEX = /\bBasic\s+([A-Za-z0-9+/]{8,}={0,2})(?![A-Za-z0-9+/=])/gi;
  static readonly #RAW_JWT_REGEX =
    /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;
  static readonly #VOLOUX_TOKEN_REGEX = /\bvopq_[A-Za-z0-9_-]{8,}/g;
  static readonly #API_KEY_REGEX =
    /\b(?:sk_live_|sk_test_|whsec_|AKIA|ghp_|gho_|github_pat_|glpat-|xox[bpas]-)[A-Za-z0-9_-]{8,}/g;
  static readonly #IBAN_REGEX = /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,4})?\b/g;
  static readonly #PAN_REGEX = /(?<!\d)\d(?:[ -]?\d){12,18}(?!\d)/g;
  static readonly #EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

  static readonly #SENSITIVE_SUBSTRING_KEYS: readonly string[] = [
    "password",
    "passwd",
    "secret",
    "apikey",
    "api_key",
    "privatekey",
    "private_key",
    "accesstoken",
    "access_token",
    "refreshtoken",
    "refresh_token",
    "clientsecret",
    "client_secret",
    "passphrase",
    "credential",
    "cardnumber",
    "card_number",
    "cookie",
    "authorization",
  ];
  static readonly #SENSITIVE_TOKEN_KEYS: ReadonlySet<string> = new Set([
    "ssn",
    "cvv",
    "cvv2",
    "cvc",
  ]);

  static redactBySchema(
    value: unknown,
    schemaNode?: AnySchemaNode,
    options?: RedactionOptions,
  ): unknown {
    const maxDepth = SchemaRedactor.#resolveMaxDepth(options?.maxDepth);
    const ancestors = new WeakSet<object>();
    return SchemaRedactor.#redactValue(value, schemaNode, options, ancestors, 0, maxDepth);
  }

  static redactFreeformString(input: string, options?: RedactionOptions): string {
    const luhnCheckPan = options?.luhnCheckPan ?? true;
    let redacted = input
      .replaceAll(SchemaRedactor.#PEM_PGP_BLOCK_REGEX, "[REDACTED:SECRET]")
      .replaceAll(SchemaRedactor.#PEM_PGP_HEADER_REGEX, "[REDACTED:SECRET]")
      .replaceAll(SchemaRedactor.#BEARER_JWT_REGEX, "Bearer [REDACTED:SECRET]")
      .replaceAll(SchemaRedactor.#BASIC_AUTH_REGEX, (match, token: string) =>
        SchemaRedactor.#looksLikeBasicToken(token) ? "Basic [REDACTED:SECRET]" : match,
      )
      .replaceAll(SchemaRedactor.#RAW_JWT_REGEX, "[REDACTED:SECRET]")
      .replaceAll(SchemaRedactor.#VOLOUX_TOKEN_REGEX, "[REDACTED:SECRET]")
      .replaceAll(SchemaRedactor.#API_KEY_REGEX, "[REDACTED:SECRET]")
      .replaceAll(SchemaRedactor.#IBAN_REGEX, (candidate) => {
        const compact = candidate.replaceAll(" ", "");
        return compact.length >= 15 && compact.length <= 34 ? "[REDACTED:PII]" : candidate;
      })
      .replaceAll(SchemaRedactor.#EMAIL_REGEX, "[REDACTED:PII]")
      .replaceAll(SchemaRedactor.#PAN_REGEX, (candidate) => {
        const digitsOnly = candidate.replaceAll(/\D/g, "");
        if (digitsOnly.length < 13 || digitsOnly.length > 19) {
          return candidate;
        }
        if (luhnCheckPan && !SchemaRedactor.#passesLuhn(digitsOnly)) {
          return candidate;
        }
        return "[REDACTED:PII]";
      });

    if (options?.customRules !== undefined) {
      for (const rule of options.customRules) {
        const flags = rule.pattern.flags.includes("g")
          ? rule.pattern.flags
          : `${rule.pattern.flags}g`;
        const globalPattern = new RegExp(rule.pattern.source, flags);
        redacted = redacted.replaceAll(globalPattern, rule.replacement);
      }
    }

    return redacted;
  }

  static #redactValue(
    value: unknown,
    schemaNode: AnySchemaNode | undefined,
    options: RedactionOptions | undefined,
    ancestors: WeakSet<object>,
    depth: number,
    maxDepth: number,
  ): unknown {
    if (schemaNode !== undefined) {
      if (schemaNode.metadata.secret || schemaNode.metadata.encrypted) {
        return "[REDACTED:SECRET]";
      }
      if (schemaNode.metadata.pii) {
        return "[REDACTED:PII]";
      }
      if (schemaNode.metadata.variants !== undefined && schemaNode.metadata.variants.length > 0) {
        return SchemaRedactor.#redactUnion(
          value,
          schemaNode.metadata.variants,
          options,
          ancestors,
          depth,
          maxDepth,
        );
      }
    }

    if (typeof value === "string") {
      return SchemaRedactor.redactFreeformString(value, options);
    }

    if (value === null || typeof value !== "object") {
      return value;
    }

    if (SchemaRedactor.#isBinaryValue(value)) {
      return "[REDACTED:BINARY]";
    }

    if (value instanceof Date) {
      return Number.isFinite(value.getTime()) ? value.toISOString() : "Invalid Date";
    }

    if (value instanceof RegExp) {
      return String(value);
    }

    if (ancestors.has(value)) {
      return "[Circular]";
    }

    if (depth >= maxDepth) {
      return "[MaxDepth]";
    }

    if (value instanceof Error) {
      ancestors.add(value);
      try {
        const redactedError: Record<string, unknown> = {};
        SchemaRedactor.#defineSafeProperty(
          redactedError,
          "name",
          SchemaRedactor.redactFreeformString(value.name, options),
        );
        SchemaRedactor.#defineSafeProperty(
          redactedError,
          "message",
          SchemaRedactor.redactFreeformString(value.message, options),
        );
        if (value.stack !== undefined) {
          SchemaRedactor.#defineSafeProperty(
            redactedError,
            "stack",
            SchemaRedactor.redactFreeformString(value.stack, options),
          );
        }
        return redactedError;
      } finally {
        ancestors.delete(value);
      }
    }

    if (Array.isArray(value)) {
      ancestors.add(value);
      try {
        const elementSchema = schemaNode?.metadata.element;
        return value.map((item) =>
          SchemaRedactor.#redactValue(item, elementSchema, options, ancestors, depth + 1, maxDepth),
        );
      } finally {
        ancestors.delete(value);
      }
    }

    if (value instanceof Map) {
      ancestors.add(value);
      try {
        const valueSchema = schemaNode?.metadata.valueSchema;
        const entries: Array<[unknown, unknown]> = [];
        for (const [mapKey, mapVal] of value.entries()) {
          const redactedKey = SchemaRedactor.#redactValue(
            mapKey,
            undefined,
            options,
            ancestors,
            depth + 1,
            maxDepth,
          );
          const redactedVal =
            typeof mapKey === "string" && SchemaRedactor.#isSensitiveKey(mapKey, options)
              ? "[REDACTED:SECRET]"
              : SchemaRedactor.#redactValue(
                  mapVal,
                  valueSchema,
                  options,
                  ancestors,
                  depth + 1,
                  maxDepth,
                );
          entries.push([redactedKey, redactedVal]);
        }
        return entries;
      } finally {
        ancestors.delete(value);
      }
    }

    if (value instanceof Set) {
      ancestors.add(value);
      try {
        const elementSchema = schemaNode?.metadata.element;
        const items: unknown[] = [];
        for (const item of value.values()) {
          items.push(
            SchemaRedactor.#redactValue(
              item,
              elementSchema,
              options,
              ancestors,
              depth + 1,
              maxDepth,
            ),
          );
        }
        return items;
      } finally {
        ancestors.delete(value);
      }
    }

    ancestors.add(value);
    try {
      return SchemaRedactor.#redactPlainObject(
        value,
        schemaNode?.metadata.shape,
        schemaNode?.metadata.valueSchema,
        options,
        ancestors,
        depth,
        maxDepth,
      );
    } finally {
      ancestors.delete(value);
    }
  }

  static #redactPlainObject(
    value: object,
    shape: Readonly<Record<string, AnySchemaNode>> | undefined,
    valueSchema: AnySchemaNode | undefined,
    options: RedactionOptions | undefined,
    ancestors: WeakSet<object>,
    depth: number,
    maxDepth: number,
  ): Record<string, unknown> {
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (SchemaRedactor.#FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      const fieldSchema = shape?.[key] ?? valueSchema;
      if (fieldSchema !== undefined) {
        if (fieldSchema.metadata.secret || fieldSchema.metadata.encrypted) {
          SchemaRedactor.#defineSafeProperty(output, key, "[REDACTED:SECRET]");
          continue;
        }
        if (fieldSchema.metadata.pii) {
          SchemaRedactor.#defineSafeProperty(output, key, "[REDACTED:PII]");
          continue;
        }
      }
      if (SchemaRedactor.#isSensitiveKey(key, options)) {
        SchemaRedactor.#defineSafeProperty(output, key, "[REDACTED:SECRET]");
        continue;
      }
      SchemaRedactor.#defineSafeProperty(
        output,
        key,
        SchemaRedactor.#redactValue(entry, fieldSchema, options, ancestors, depth + 1, maxDepth),
      );
    }
    return output;
  }

  static #redactUnion(
    value: unknown,
    variants: readonly AnySchemaNode[],
    options: RedactionOptions | undefined,
    ancestors: WeakSet<object>,
    depth: number,
    maxDepth: number,
  ): unknown {
    const matching: AnySchemaNode[] = [];
    for (const variant of variants) {
      try {
        if (variant.parse(value).ok) {
          matching.push(variant);
        }
      } catch {
        // Ignore parse failures on exotic or circular values.
      }
    }

    if (matching.length === 1 && matching[0] !== undefined) {
      return SchemaRedactor.#redactValue(value, matching[0], options, ancestors, depth, maxDepth);
    }

    const candidates = matching.length > 0 ? matching : variants;
    if (
      value !== null &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      !SchemaRedactor.#isBinaryValue(value) &&
      !(value instanceof Date) &&
      !(value instanceof RegExp) &&
      !(value instanceof Error) &&
      !(value instanceof Map) &&
      !(value instanceof Set)
    ) {
      if (ancestors.has(value)) {
        return "[Circular]";
      }
      if (depth >= maxDepth) {
        return "[MaxDepth]";
      }
      ancestors.add(value);
      try {
        return SchemaRedactor.#redactUnionObject(
          value,
          candidates,
          options,
          ancestors,
          depth,
          maxDepth,
        );
      } finally {
        ancestors.delete(value);
      }
    }

    if (value !== null && value !== undefined) {
      if (candidates.some((variant) => variant.metadata.secret || variant.metadata.encrypted)) {
        return "[REDACTED:SECRET]";
      }
      if (candidates.some((variant) => variant.metadata.pii)) {
        return "[REDACTED:PII]";
      }
    }

    return SchemaRedactor.#redactValue(value, undefined, options, ancestors, depth, maxDepth);
  }

  static #redactUnionObject(
    value: object,
    candidates: readonly AnySchemaNode[],
    options: RedactionOptions | undefined,
    ancestors: WeakSet<object>,
    depth: number,
    maxDepth: number,
  ): Record<string, unknown> {
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (SchemaRedactor.#FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      const fieldSchemas: AnySchemaNode[] = [];
      for (const variant of candidates) {
        const candidateSchema = variant.metadata.shape?.[key] ?? variant.metadata.valueSchema;
        if (candidateSchema !== undefined) {
          fieldSchemas.push(candidateSchema);
        }
      }
      if (fieldSchemas.some((node) => node.metadata.secret || node.metadata.encrypted)) {
        SchemaRedactor.#defineSafeProperty(output, key, "[REDACTED:SECRET]");
        continue;
      }
      if (fieldSchemas.some((node) => node.metadata.pii)) {
        SchemaRedactor.#defineSafeProperty(output, key, "[REDACTED:PII]");
        continue;
      }
      if (SchemaRedactor.#isSensitiveKey(key, options)) {
        SchemaRedactor.#defineSafeProperty(output, key, "[REDACTED:SECRET]");
        continue;
      }
      if (fieldSchemas.length === 1 && fieldSchemas[0] !== undefined) {
        SchemaRedactor.#defineSafeProperty(
          output,
          key,
          SchemaRedactor.#redactValue(
            entry,
            fieldSchemas[0],
            options,
            ancestors,
            depth + 1,
            maxDepth,
          ),
        );
      } else if (fieldSchemas.length > 1) {
        SchemaRedactor.#defineSafeProperty(
          output,
          key,
          SchemaRedactor.#redactUnion(entry, fieldSchemas, options, ancestors, depth + 1, maxDepth),
        );
      } else {
        SchemaRedactor.#defineSafeProperty(
          output,
          key,
          SchemaRedactor.#redactValue(entry, undefined, options, ancestors, depth + 1, maxDepth),
        );
      }
    }
    return output;
  }

  static #isSensitiveKey(key: string, options: RedactionOptions | undefined): boolean {
    const snake = key
      .replaceAll(/([a-z0-9])([A-Z])/g, "$1_$2")
      .replaceAll("-", "_")
      .toLowerCase();
    for (const pattern of SchemaRedactor.#SENSITIVE_SUBSTRING_KEYS) {
      if (snake.includes(pattern)) {
        return true;
      }
    }
    const tokens = snake.split(/[^a-z0-9]+/).filter((token) => token.length > 0);
    for (const token of tokens) {
      if (SchemaRedactor.#SENSITIVE_TOKEN_KEYS.has(token)) {
        return true;
      }
    }
    if (options?.sensitiveKeyPatterns !== undefined) {
      for (const regex of options.sensitiveKeyPatterns) {
        const stateless =
          regex.global || regex.sticky
            ? new RegExp(regex.source, regex.flags.replaceAll(/[gy]/g, ""))
            : regex;
        if (stateless.test(key)) {
          return true;
        }
      }
    }
    return false;
  }

  static #isBinaryValue(value: object): boolean {
    if (Buffer.isBuffer(value) || ArrayBuffer.isView(value) || value instanceof ArrayBuffer) {
      return true;
    }
    return typeof SharedArrayBuffer !== "undefined" && value instanceof SharedArrayBuffer;
  }

  static #looksLikeBasicToken(token: string): boolean {
    if (/[+/=]/.test(token) || /\d/.test(token)) {
      return true;
    }
    return /[A-Z]/.test(token) && /[a-z]/.test(token);
  }

  static #passesLuhn(digits: string): boolean {
    let sum = 0;
    let shouldDouble = false;
    for (let index = digits.length - 1; index >= 0; index -= 1) {
      let digit = digits.charCodeAt(index) - 48;
      if (digit < 0 || digit > 9) {
        return false;
      }
      if (shouldDouble) {
        digit *= 2;
        if (digit > 9) {
          digit -= 9;
        }
      }
      sum += digit;
      shouldDouble = !shouldDouble;
    }
    return sum % 10 === 0;
  }

  static #resolveMaxDepth(maxDepth: number | undefined): number {
    if (maxDepth === undefined) {
      return SchemaRedactor.#DEFAULT_MAX_DEPTH;
    }
    if (!Number.isFinite(maxDepth) || maxDepth < 0) {
      return SchemaRedactor.#DEFAULT_MAX_DEPTH;
    }
    return Math.floor(maxDepth);
  }

  static #defineSafeProperty(target: Record<string, unknown>, key: string, value: unknown): void {
    Object.defineProperty(target, key, {
      value,
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
}
