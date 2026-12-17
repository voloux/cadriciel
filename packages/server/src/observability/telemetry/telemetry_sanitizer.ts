import { UNBOUNDED_METRIC_LABELS } from "../constants/unbounded_metric_labels.js";
import { SchemaRedactor } from "../redaction/schema_redactor.js";

import type { SpanRecord } from "../types/span_record.js";

export class TelemetrySanitizer {
  static readonly #DEFAULT_MAX_LABEL_VALUE_LENGTH = 128;

  static normalizeLabelKey(key: string): string {
    return key.replaceAll(/[_-]/g, "").toLowerCase();
  }

  static buildNormalizedUnboundedSet(
    extra?: readonly string[] | ReadonlySet<string>,
  ): ReadonlySet<string> {
    const normalized = new Set<string>();
    for (const label of UNBOUNDED_METRIC_LABELS) {
      normalized.add(TelemetrySanitizer.normalizeLabelKey(label));
    }
    if (extra !== undefined) {
      for (const label of extra) {
        normalized.add(TelemetrySanitizer.normalizeLabelKey(label));
      }
    }
    return normalized;
  }

  static resolveMaxLabelValueLength(value: number | undefined): number {
    if (value === undefined || !Number.isFinite(value) || value < 1) {
      return TelemetrySanitizer.#DEFAULT_MAX_LABEL_VALUE_LENGTH;
    }
    return Math.floor(value);
  }

  static sanitizeLabels(
    labels: Readonly<Record<string, string>>,
    normalizedUnbounded: ReadonlySet<string>,
    maxLabelValueLength: number,
  ): Record<string, string> {
    const safe: Record<string, string> = {};
    for (const [key, value] of Object.entries(labels)) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        continue;
      }
      if (normalizedUnbounded.has(TelemetrySanitizer.normalizeLabelKey(key))) {
        continue;
      }
      const redacted = SchemaRedactor.redactFreeformString(value);
      const bounded =
        redacted.length > maxLabelValueLength ? redacted.slice(0, maxLabelValueLength) : redacted;
      Object.defineProperty(safe, key, {
        value: bounded,
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    return safe;
  }

  static sanitizeSpan(span: SpanRecord): SpanRecord {
    const redactedAttributes = SchemaRedactor.redactBySchema(span.attributes);
    const sanitizedAttrs: Record<string, string | number | boolean> = {};
    if (
      typeof redactedAttributes === "object" &&
      redactedAttributes !== null &&
      !Array.isArray(redactedAttributes)
    ) {
      for (const [key, value] of Object.entries(redactedAttributes)) {
        if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
          Object.defineProperty(sanitizedAttrs, key, {
            value,
            enumerable: true,
            writable: true,
            configurable: true,
          });
        }
      }
    }
    return {
      ...span,
      attributes: sanitizedAttrs,
      ...(span.exceptionMessage === undefined
        ? {}
        : { exceptionMessage: SchemaRedactor.redactFreeformString(span.exceptionMessage) }),
      ...(span.exceptionStack === undefined
        ? {}
        : { exceptionStack: SchemaRedactor.redactFreeformString(span.exceptionStack) }),
    };
  }
}
