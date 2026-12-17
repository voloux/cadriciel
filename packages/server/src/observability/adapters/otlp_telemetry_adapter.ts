import { UNBOUNDED_METRIC_LABELS } from "../constants/unbounded_metric_labels.js";
import { SchemaRedactor } from "../redaction/schema_redactor.js";

import type { LogEntry } from "../types/log_entry.js";
import type { MetricRecord } from "../types/metric_record.js";
import type { SpanRecord } from "../types/span_record.js";
import type { TelemetryPort } from "../types/telemetry_port.js";

export class OtlpTelemetryAdapter implements TelemetryPort {
  readonly name = "otlp-telemetry";
  readonly #endpoint: string;
  readonly #sampleRate: number;
  readonly #maxBatchSize: number;
  readonly #spans: SpanRecord[] = [];
  readonly #metrics: MetricRecord[] = [];
  readonly #logs: LogEntry[] = [];
  #sampleCounter = 0;

  constructor(config: {
    readonly endpoint: string;
    readonly sampleRate?: number;
    readonly maxBatchSize?: number;
  }) {
    this.#endpoint = config.endpoint;
    this.#sampleRate = Math.min(1, Math.max(0, config.sampleRate ?? 0.1));
    this.#maxBatchSize = Math.max(1, config.maxBatchSize ?? 512);
  }

  get endpoint(): string {
    return this.#endpoint;
  }

  get sampleRate(): number {
    return this.#sampleRate;
  }

  recordSpan(span: SpanRecord): void {
    this.#sampleCounter += 1;
    const shouldSample =
      span.status === "error" ||
      this.#sampleRate >= 1 ||
      (this.#sampleRate > 0 && this.#sampleCounter % Math.round(1 / this.#sampleRate) === 0);
    if (!shouldSample) {
      return;
    }
    if (this.#spans.length >= this.#maxBatchSize) {
      this.#spans.shift();
    }
    this.#spans.push({
      ...span,
      ...(span.exceptionMessage === undefined
        ? {}
        : { exceptionMessage: SchemaRedactor.redactFreeformString(span.exceptionMessage) }),
    });
  }

  recordHistogram(name: string, value: number, labels: Readonly<Record<string, string>>): void {
    if (this.#metrics.length >= this.#maxBatchSize) {
      this.#metrics.shift();
    }
    this.#metrics.push({
      kind: "histogram",
      name,
      value,
      labels: OtlpTelemetryAdapter.#sanitizeLabels(labels),
      timestampMs: Date.now(),
    });
  }

  incrementCounter(name: string, value: number, labels: Readonly<Record<string, string>>): void {
    if (this.#metrics.length >= this.#maxBatchSize) {
      this.#metrics.shift();
    }
    this.#metrics.push({
      kind: "counter",
      name,
      value,
      labels: OtlpTelemetryAdapter.#sanitizeLabels(labels),
      timestampMs: Date.now(),
    });
  }

  log(entry: LogEntry): void {
    if (this.#logs.length >= this.#maxBatchSize) {
      this.#logs.shift();
    }
    this.#logs.push({
      ...entry,
      message: SchemaRedactor.redactFreeformString(entry.message),
      fields: OtlpTelemetryAdapter.#redactRecord(entry.fields),
    });
  }

  async flush(): Promise<void> {
    if (this.#endpoint.startsWith("http://") || this.#endpoint.startsWith("https://")) {
      const payload = {
        spans: this.#spans.splice(0),
        metrics: this.#metrics.splice(0),
        logs: this.#logs.splice(0),
      };
      if (payload.spans.length === 0 && payload.metrics.length === 0 && payload.logs.length === 0) {
        return;
      }
      try {
        await fetch(this.#endpoint, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(2000),
        });
      } catch {
        // Export failure is non-fatal to request execution.
      }
    } else {
      this.#spans.length = 0;
      this.#metrics.length = 0;
      this.#logs.length = 0;
    }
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

  static #sanitizeLabels(labels: Readonly<Record<string, string>>): Record<string, string> {
    const safe: Record<string, string> = {};
    for (const [key, value] of Object.entries(labels)) {
      if (!UNBOUNDED_METRIC_LABELS.has(key)) {
        safe[key] = SchemaRedactor.redactFreeformString(value);
      }
    }
    return safe;
  }

  static #redactRecord(record: Readonly<Record<string, unknown>>): Record<string, unknown> {
    const redacted = SchemaRedactor.redactBySchema(record);
    if (typeof redacted === "object" && redacted !== null && !Array.isArray(redacted)) {
      return { ...redacted };
    }
    return {};
  }
}
