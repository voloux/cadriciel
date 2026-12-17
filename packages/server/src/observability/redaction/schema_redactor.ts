import type { AnySchemaNode } from "../../schema-engine/index.js";

export class SchemaRedactor {
  static readonly #BEARER_JWT_REGEX = /Bearer\s+[A-Za-z0-9_-]{12,}(?:\.[A-Za-z0-9_-]{8,}){0,2}/gi;
  static readonly #RAW_JWT_REGEX =
    /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;
  static readonly #PEM_KEY_REGEX =
    /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g;
  static readonly #IBAN_REGEX = /\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/g;
  static readonly #PAN_REGEX = /\b(?:\d[ -]*?){13,19}\b/g;
  static readonly #API_KEY_REGEX = /\b(?:sk_live_|sk_test_|AKIA|ghp_|xoxb-)[A-Za-z0-9_-]{12,}\b/g;
  static readonly #EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

  static redactBySchema(value: unknown, schemaNode?: AnySchemaNode): unknown {
    if (schemaNode !== undefined) {
      if (schemaNode.metadata.secret) {
        return "[REDACTED:SECRET]";
      }
      if (schemaNode.metadata.pii) {
        return "[REDACTED:PII]";
      }
    }

    if (typeof value === "string") {
      return SchemaRedactor.redactFreeformString(value);
    }

    if (Array.isArray(value)) {
      const elementSchema = schemaNode?.metadata.element;
      return value.map((item) => SchemaRedactor.redactBySchema(item, elementSchema));
    }

    if (typeof value === "object" && value !== null) {
      const shape = schemaNode?.metadata.shape;
      const valueSchema = schemaNode?.metadata.valueSchema;
      const output: Record<string, unknown> = {};
      for (const [key, entry] of Object.entries(value)) {
        const lowerKey = key.toLowerCase();
        const fieldSchema = shape?.[key] ?? valueSchema;
        if (fieldSchema !== undefined) {
          output[key] = SchemaRedactor.redactBySchema(entry, fieldSchema);
        } else if (
          lowerKey.includes("password") ||
          lowerKey.includes("secret") ||
          lowerKey.includes("apikey") ||
          lowerKey.includes("authorization") ||
          lowerKey.includes("privatekey")
        ) {
          output[key] = "[REDACTED:SECRET]";
        } else {
          output[key] = SchemaRedactor.redactBySchema(entry);
        }
      }
      return output;
    }

    return value;
  }

  static redactFreeformString(input: string): string {
    return input
      .replaceAll(SchemaRedactor.#PEM_KEY_REGEX, "[REDACTED:SECRET]")
      .replaceAll(SchemaRedactor.#BEARER_JWT_REGEX, "Bearer [REDACTED:SECRET]")
      .replaceAll(SchemaRedactor.#RAW_JWT_REGEX, "[REDACTED:SECRET]")
      .replaceAll(SchemaRedactor.#API_KEY_REGEX, "[REDACTED:SECRET]")
      .replaceAll(SchemaRedactor.#IBAN_REGEX, "[REDACTED:PII]")
      .replaceAll(SchemaRedactor.#EMAIL_REGEX, "[REDACTED:PII]")
      .replaceAll(SchemaRedactor.#PAN_REGEX, (candidate) => {
        const digitsOnly = candidate.replaceAll(/\D/g, "");
        return digitsOnly.length >= 13 && digitsOnly.length <= 19 ? "[REDACTED:PII]" : candidate;
      });
  }
}
