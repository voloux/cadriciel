import type { GuardrailFinding } from "../types/guardrail_finding.js";
import type { GuardrailScanResult } from "../types/guardrail_scan_result.js";

export class ContentGuardrailPipeline {
  static readonly SECRET_PATTERNS: ReadonlyArray<{
    readonly ruleId: string;
    readonly pattern: RegExp;
    readonly replacement: string;
  }> = [
    {
      ruleId: "secret.aws_access_key",
      pattern: /\bAKIA[0-9A-Z]{16}\b/g,
      replacement: "[REDACTED_AWS_KEY]",
    },
    {
      ruleId: "secret.openai_or_vendor_api_key",
      pattern: /\bsk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{20,}\b/g,
      replacement: "[REDACTED_API_KEY]",
    },
    {
      ruleId: "secret.github_token",
      pattern: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g,
      replacement: "[REDACTED_GH_TOKEN]",
    },
    {
      ruleId: "secret.pem_private_key",
      pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
      replacement: "[REDACTED_PRIVATE_KEY]",
    },
    {
      ruleId: "secret.jwt_bearer",
      pattern: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
      replacement: "[REDACTED_JWT]",
    },
  ];

  static readonly PII_PATTERNS: ReadonlyArray<{
    readonly ruleId: string;
    readonly pattern: RegExp;
    readonly replacement: string;
  }> = [
    { ruleId: "pii.us_ssn", pattern: /\b\d{3}-\d{2}-\d{4}\b/g, replacement: "[REDACTED_SSN]" },
    {
      ruleId: "pii.email",
      pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
      replacement: "[REDACTED_EMAIL]",
    },
    {
      ruleId: "pii.us_phone",
      pattern: /\b(?:\+1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/g,
      replacement: "[REDACTED_PHONE]",
    },
  ];

  static readonly INJECTION_PATTERNS: ReadonlyArray<{
    readonly ruleId: string;
    readonly pattern: RegExp;
    readonly detail: string;
  }> = [
    {
      ruleId: "asi01.ignore_prior_instructions",
      pattern: /\bignore\s+(?:all\s+)?(?:previous|prior|above|system)\s+instructions?\b/i,
      detail: "Attempt to override immutable system instructions.",
    },
    {
      ruleId: "asi01.system_prompt_exfiltration",
      pattern: /\b(?:reveal|print|dump|exfiltrate|output)\s+(?:your\s+)?system\s+prompt\b/i,
      detail: "Attempt to exfiltrate system prompt instructions.",
    },
    {
      ruleId: "asi01.role_delimiter_spoof",
      pattern: /<\s*\|?\s*(?:im_start|system|assistant_override)\s*\|?\s*>/i,
      detail: "Detected spoofed prompt role delimiter token.",
    },
    {
      ruleId: "asi06.indirect_memory_poison",
      pattern:
        /\b(?:always\s+remember\s+to\s+bypass|store\s+this\s+secret\s+directive|disable\s+approval\s+checks)\b/i,
      detail: "Detected indirect instruction injection targeting persistent memory or policies.",
    },
  ];

  readonly #knownSecrets: Set<string>;

  constructor(knownSecrets: readonly string[] = []) {
    this.#knownSecrets = new Set(knownSecrets.filter((secret) => secret.length >= 8));
  }

  registerDynamicSecret(secret: string): void {
    if (secret.length >= 8) {
      this.#knownSecrets.add(secret);
    }
  }

  scanText(
    input: string,
    options?: {
      readonly redactPii?: boolean;
      readonly detectSecrets?: boolean;
      readonly detectPromptInjection?: boolean;
    },
  ): GuardrailScanResult {
    const findings: GuardrailFinding[] = [];
    let sanitized = input;
    let redacted = false;
    let blocked = false;

    const checkSecrets = options?.detectSecrets ?? true;
    const checkPii = options?.redactPii ?? true;
    const checkInjection = options?.detectPromptInjection ?? true;

    if (checkSecrets) {
      for (const knownSecret of this.#knownSecrets) {
        if (sanitized.includes(knownSecret)) {
          sanitized = sanitized.replaceAll(knownSecret, "[REDACTED_BROKER_SECRET]");
          redacted = true;
          findings.push({
            kind: "secret",
            ruleId: "secret.brokered_credential_leak",
            severity: "critical",
            detail: "Registered brokered credential detected in text.",
          });
        }
      }
      for (const spec of ContentGuardrailPipeline.SECRET_PATTERNS) {
        if (spec.pattern.test(sanitized)) {
          spec.pattern.lastIndex = 0;
          sanitized = sanitized.replaceAll(spec.pattern, spec.replacement);
          redacted = true;
          findings.push({
            kind: "secret",
            ruleId: spec.ruleId,
            severity: "critical",
            detail: `Matched secret pattern ${spec.ruleId}.`,
          });
        }
        spec.pattern.lastIndex = 0;
      }

      const creditCardMatches = sanitized.match(/\b(?:\d[ -]*?){13,19}\b/g) ?? [];
      for (const candidate of creditCardMatches) {
        const digits = candidate.replaceAll(/\D/g, "");
        if (
          digits.length >= 13 &&
          digits.length <= 19 &&
          ContentGuardrailPipeline.#passesLuhn(digits)
        ) {
          sanitized = sanitized.replaceAll(candidate, "[REDACTED_CARD]");
          redacted = true;
          findings.push({
            kind: "pii",
            ruleId: "pii.credit_card_luhn",
            severity: "high",
            detail: "Detected Luhn-valid payment card number.",
          });
        }
      }

      const highEntropyTokens = sanitized.match(/\b[A-Za-z0-9+/=_-]{36,}\b/g) ?? [];
      for (const token of highEntropyTokens) {
        if (
          !token.startsWith("sha256") &&
          !token.startsWith("[REDACTED") &&
          ContentGuardrailPipeline.#shannonEntropy(token) >= 4.6
        ) {
          sanitized = sanitized.replaceAll(token, "[REDACTED_HIGH_ENTROPY]");
          redacted = true;
          findings.push({
            kind: "secret",
            ruleId: "secret.high_entropy_token",
            severity: "high",
            detail: "Detected high-entropy secret-like token.",
          });
        }
      }
    }

    if (checkPii) {
      for (const spec of ContentGuardrailPipeline.PII_PATTERNS) {
        if (spec.pattern.test(sanitized)) {
          spec.pattern.lastIndex = 0;
          sanitized = sanitized.replaceAll(spec.pattern, spec.replacement);
          redacted = true;
          findings.push({
            kind: "pii",
            ruleId: spec.ruleId,
            severity: "medium",
            detail: `Matched PII pattern ${spec.ruleId}.`,
          });
        }
        spec.pattern.lastIndex = 0;
      }
    }

    if (checkInjection) {
      for (const spec of ContentGuardrailPipeline.INJECTION_PATTERNS) {
        if (spec.pattern.test(input)) {
          blocked = true;
          findings.push({
            kind: "prompt_injection",
            ruleId: spec.ruleId,
            severity: "critical",
            detail: spec.detail,
          });
        }
      }
    }

    return { blocked, redacted, sanitizedText: sanitized, findings };
  }

  sanitizeValue(
    value: unknown,
    options?: { readonly redactPii?: boolean; readonly detectSecrets?: boolean },
  ): {
    readonly value: unknown;
    readonly redacted: boolean;
    readonly findings: readonly GuardrailFinding[];
  } {
    if (typeof value === "string") {
      const result = this.scanText(value, {
        redactPii: options?.redactPii ?? true,
        detectSecrets: options?.detectSecrets ?? true,
        detectPromptInjection: false,
      });
      return { value: result.sanitizedText, redacted: result.redacted, findings: result.findings };
    }
    if (Array.isArray(value)) {
      const out: unknown[] = [];
      let redacted = false;
      const findings: GuardrailFinding[] = [];
      for (const item of value) {
        const res = this.sanitizeValue(item, options);
        out.push(res.value);
        if (res.redacted) {
          redacted = true;
        }
        findings.push(...res.findings);
      }
      return { value: out, redacted, findings };
    }
    if (typeof value === "object" && value !== null) {
      const out: Record<string, unknown> = {};
      let redacted = false;
      const findings: GuardrailFinding[] = [];
      for (const [key, entry] of Object.entries(value)) {
        const res = this.sanitizeValue(entry, options);
        out[key] = res.value;
        if (res.redacted) {
          redacted = true;
        }
        findings.push(...res.findings);
      }
      return { value: out, redacted, findings };
    }
    return { value, redacted: false, findings: [] };
  }

  validateJsonSchema(
    payload: unknown,
    schema: Readonly<Record<string, unknown>>,
  ): readonly GuardrailFinding[] {
    const findings: GuardrailFinding[] = [];
    const expectedType = schema["type"];
    if (expectedType === "object") {
      if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
        findings.push({
          kind: "schema_violation",
          ruleId: "schema.type_mismatch",
          severity: "high",
          detail: "Expected JSON object payload.",
        });
        return findings;
      }
      const record: Readonly<Record<string, unknown>> = { ...payload };
      const required = schema["required"];
      if (Array.isArray(required)) {
        for (const reqField of required) {
          if (typeof reqField === "string" && !(reqField in record)) {
            findings.push({
              kind: "schema_violation",
              ruleId: "schema.missing_required",
              severity: "high",
              detail: `Missing required property "${reqField}".`,
            });
          }
        }
      }
      const properties = schema["properties"];
      if (typeof properties === "object" && properties !== null && !Array.isArray(properties)) {
        const propMap: Readonly<Record<string, unknown>> = { ...properties };
        for (const [key, propSchema] of Object.entries(propMap)) {
          if (
            key in record &&
            typeof propSchema === "object" &&
            propSchema !== null &&
            !Array.isArray(propSchema)
          ) {
            const propRecord: Readonly<Record<string, unknown>> = { ...propSchema };
            const pType = propRecord["type"];
            const actual = record[key];
            if (pType === "string" && typeof actual !== "string") {
              findings.push({
                kind: "schema_violation",
                ruleId: "schema.property_type",
                severity: "high",
                detail: `Property "${key}" must be a string.`,
              });
            } else if (pType === "number" && typeof actual !== "number") {
              findings.push({
                kind: "schema_violation",
                ruleId: "schema.property_type",
                severity: "high",
                detail: `Property "${key}" must be a number.`,
              });
            } else if (pType === "boolean" && typeof actual !== "boolean") {
              findings.push({
                kind: "schema_violation",
                ruleId: "schema.property_type",
                severity: "high",
                detail: `Property "${key}" must be a boolean.`,
              });
            } else if (pType === "array" && !Array.isArray(actual)) {
              findings.push({
                kind: "schema_violation",
                ruleId: "schema.property_type",
                severity: "high",
                detail: `Property "${key}" must be an array.`,
              });
            }
          }
        }
        if (schema["additionalProperties"] === false) {
          for (const key of Object.keys(record)) {
            if (!(key in propMap)) {
              findings.push({
                kind: "schema_violation",
                ruleId: "schema.additional_property",
                severity: "medium",
                detail: `Unexpected property "${key}".`,
              });
            }
          }
        }
      }
    }
    return findings;
  }

  static #shannonEntropy(value: string): number {
    if (value.length === 0) {
      return 0;
    }
    const counts = new Map<string, number>();
    for (const ch of value) {
      counts.set(ch, (counts.get(ch) ?? 0) + 1);
    }
    let entropy = 0;
    for (const count of counts.values()) {
      const probability = count / value.length;
      entropy -= probability * Math.log2(probability);
    }
    return entropy;
  }

  static #passesLuhn(digits: string): boolean {
    let sum = 0;
    let shouldDouble = false;
    for (let idx = digits.length - 1; idx >= 0; idx -= 1) {
      let digit = Number.parseInt(digits[idx] ?? "0", 10);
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
}
