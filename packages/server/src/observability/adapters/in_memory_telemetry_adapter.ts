import { UNBOUNDED_METRIC_LABELS } from "../constants/unbounded_metric_labels.js";
import { SchemaRedactor } from "../redaction/schema_redactor.js";

import type { LogEntry } from "../types/log_entry.js";
import type { MetricRecord } from "../types/metric_record.js";
import type { SpanRecord } from "../types/span_record.js";
import type { TelemetryPort } from "../types/telemetry_port.js";

export class InMemoryTelemetryAdapter implements TelemetryPort {
  readonly name = "in-memory-telemetry";
  readonly #spans: SpanRecord[] = [];
  readonly #metrics: MetricRecord[] = [];
  readonly #logs: LogEntry[] = [];

  recordSpan(span: SpanRecord): void {
    const sanitizedAttrs: Record<string, string | number | boolean> = {};
    for (const [key, value] of Object.entries(span.attributes)) {
      sanitizedAttrs[key] =
        typeof value === "string" ? SchemaRedactor.redactFreeformString(value) : value;
    }
    this.#spans.push({
      ...span,
      attributes: sanitizedAttrs,
      ...(span.exceptionMessage === undefined
        ? {}
        : { exceptionMessage: SchemaRedactor.redactFreeformString(span.exceptionMessage) }),
      ...(span.exceptionStack === undefined
        ? {}
        : { exceptionStack: SchemaRedactor.redactFreeformString(span.exceptionStack) }),
    });
  }

  recordHistogram(name: string, value: number, labels: Readonly<Record<string, string>>): void {
    this.#metrics.push({
      kind: "histogram",
      name,
      value,
      labels: InMemoryTelemetryAdapter.#sanitizeLabels(labels),
      timestampMs: Date.now(),
    });
  }

  incrementCounter(name: string, value: number, labels: Readonly<Record<string, string>>): void {
    this.#metrics.push({
      kind: "counter",
      name,
      value,
      labels: InMemoryTelemetryAdapter.#sanitizeLabels(labels),
      timestampMs: Date.now(),
    });
  }

  log(entry: LogEntry): void {
    const redactedFields = SchemaRedactor.redactBySchema(entry.fields);
    const fieldsObject: Readonly<Record<string, unknown>> =
      typeof redactedFields === "object" &&
      redactedFields !== null &&
      !Array.isArray(redactedFields)
        ? { ...redactedFields }
        : {};
    this.#logs.push({
      ...entry,
      message: SchemaRedactor.redactFreeformString(entry.message),
      fields: fieldsObject,
    });
  }

  async flush(): Promise<void> {
    await Promise.resolve();
  }

  async dispose(): Promise<void> {
    await this.flush();
  }

  getSpans(): readonly SpanRecord[] {
    return [...this.#spans];
  }

  getMetrics(): readonly MetricRecord[] {
    return [...this.#metrics];
  }

  getLogs(): readonly LogEntry[] {
    return [...this.#logs];
  }

  clear(): void {
    this.#spans.length = 0;
    this.#metrics.length = 0;
    this.#logs.length = 0;
  }

  static #sanitizeLabels(labels: Readonly<Record<string, string>>): Record<string, string> {
    const safe: Record<string, string> = {};
    for (const [key, value] of Object.entries(labels)) {
      if (!UNBOUNDED_METRIC_LABELS.has(key)) {
        safe[key] = SchemaRedactor.redactFreeformString(value);
      }
    }
    return safe;
  }
}
