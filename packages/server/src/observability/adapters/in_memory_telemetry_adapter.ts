import { SchemaRedactor } from "../redaction/schema_redactor.js";
import { TelemetrySanitizer } from "../telemetry/telemetry_sanitizer.js";

import type { InMemoryTelemetryConfig } from "../types/in_memory_telemetry_config.js";
import type { LogEntry } from "../types/log_entry.js";
import type { MetricRecord } from "../types/metric_record.js";
import type { SpanRecord } from "../types/span_record.js";
import type { TelemetryPort } from "../types/telemetry_port.js";

export class InMemoryTelemetryAdapter implements TelemetryPort {
  readonly name = "in-memory-telemetry";
  readonly #spans: SpanRecord[] = [];
  readonly #metrics: MetricRecord[] = [];
  readonly #logs: LogEntry[] = [];
  readonly #unboundedLabels: ReadonlySet<string>;
  readonly #maxLabelValueLength: number;

  constructor(config?: InMemoryTelemetryConfig) {
    this.#unboundedLabels = TelemetrySanitizer.buildNormalizedUnboundedSet(config?.unboundedLabels);
    this.#maxLabelValueLength = TelemetrySanitizer.resolveMaxLabelValueLength(
      config?.maxLabelValueLength,
    );
  }

  recordSpan(span: SpanRecord): void {
    this.#spans.push(TelemetrySanitizer.sanitizeSpan(span));
  }

  recordHistogram(name: string, value: number, labels: Readonly<Record<string, string>>): void {
    this.#metrics.push({
      kind: "histogram",
      name,
      value,
      labels: TelemetrySanitizer.sanitizeLabels(
        labels,
        this.#unboundedLabels,
        this.#maxLabelValueLength,
      ),
      timestampMs: Date.now(),
    });
  }

  incrementCounter(name: string, value: number, labels: Readonly<Record<string, string>>): void {
    this.#metrics.push({
      kind: "counter",
      name,
      value,
      labels: TelemetrySanitizer.sanitizeLabels(
        labels,
        this.#unboundedLabels,
        this.#maxLabelValueLength,
      ),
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
}
