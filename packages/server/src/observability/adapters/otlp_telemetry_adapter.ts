import { createHash } from "node:crypto";

import { SchemaRedactor } from "../redaction/schema_redactor.js";
import { TelemetrySanitizer } from "../telemetry/telemetry_sanitizer.js";

import type { LogEntry } from "../types/log_entry.js";
import type { MetricRecord } from "../types/metric_record.js";
import type { OtlpTelemetryConfig } from "../types/otlp_telemetry_config.js";
import type { SpanRecord } from "../types/span_record.js";
import type { TelemetryPort } from "../types/telemetry_port.js";

export class OtlpTelemetryAdapter implements TelemetryPort {
  static readonly #UINT32_RANGE = 4_294_967_296;
  static readonly #DEFAULT_SAMPLE_RATE = 0.1;
  static readonly #DEFAULT_MAX_BATCH_SIZE = 512;
  static readonly #FALLBACK_MAX_BATCH_SIZE = 500;
  static readonly #DEFAULT_TIMEOUT_MS = 2000;
  static readonly #DEFAULT_MAX_RETRIES = 2;
  static readonly #DEFAULT_RETRY_BASE_DELAY_MS = 100;

  readonly name = "otlp-telemetry";
  readonly #endpoint: string;
  readonly #sampleRate: number;
  readonly #maxBatchSize: number;
  readonly #headers: Readonly<Record<string, string>>;
  readonly #timeoutMs: number;
  readonly #maxRetries: number;
  readonly #retryBaseDelayMs: number;
  readonly #fetchImpl: typeof fetch;
  readonly #onExportError?: (error: unknown) => void;
  readonly #unboundedLabels: ReadonlySet<string>;
  readonly #maxLabelValueLength: number;
  readonly #spans: SpanRecord[] = [];
  readonly #metrics: MetricRecord[] = [];
  readonly #logs: LogEntry[] = [];
  #flushChain: Promise<void> = Promise.resolve();
  #flushTimer: ReturnType<typeof setInterval> | undefined;

  constructor(config: OtlpTelemetryConfig) {
    this.#endpoint = config.endpoint;
    this.#sampleRate = OtlpTelemetryAdapter.#resolveSampleRate(config.sampleRate);
    this.#maxBatchSize = OtlpTelemetryAdapter.#resolveMaxBatchSize(config.maxBatchSize);
    this.#headers = OtlpTelemetryAdapter.#buildHeaders(config.headers);
    this.#timeoutMs =
      config.timeoutMs !== undefined && Number.isFinite(config.timeoutMs) && config.timeoutMs > 0
        ? Math.floor(config.timeoutMs)
        : OtlpTelemetryAdapter.#DEFAULT_TIMEOUT_MS;
    this.#maxRetries =
      config.maxRetries !== undefined &&
      Number.isFinite(config.maxRetries) &&
      config.maxRetries >= 0
        ? Math.floor(config.maxRetries)
        : OtlpTelemetryAdapter.#DEFAULT_MAX_RETRIES;
    this.#retryBaseDelayMs =
      config.retryBaseDelayMs !== undefined &&
      Number.isFinite(config.retryBaseDelayMs) &&
      config.retryBaseDelayMs >= 0
        ? Math.floor(config.retryBaseDelayMs)
        : OtlpTelemetryAdapter.#DEFAULT_RETRY_BASE_DELAY_MS;
    this.#fetchImpl = config.fetchImpl ?? globalThis.fetch;
    if (config.onExportError !== undefined) {
      this.#onExportError = config.onExportError;
    }
    this.#unboundedLabels = TelemetrySanitizer.buildNormalizedUnboundedSet(config.unboundedLabels);
    this.#maxLabelValueLength = TelemetrySanitizer.resolveMaxLabelValueLength(
      config.maxLabelValueLength,
    );

    if (
      config.flushIntervalMs !== undefined &&
      Number.isFinite(config.flushIntervalMs) &&
      config.flushIntervalMs > 0
    ) {
      this.#flushTimer = setInterval(() => {
        void this.flush();
      }, Math.floor(config.flushIntervalMs));
      this.#flushTimer.unref();
    }
  }

  get endpoint(): string {
    return this.#endpoint;
  }

  get sampleRate(): number {
    return this.#sampleRate;
  }

  get maxBatchSize(): number {
    return this.#maxBatchSize;
  }

  recordSpan(span: SpanRecord): void {
    if (!this.#shouldSampleSpan(span)) {
      return;
    }
    if (this.#spans.length >= this.#maxBatchSize) {
      this.#spans.shift();
    }
    this.#spans.push(TelemetrySanitizer.sanitizeSpan(span));
    if (this.#spans.length >= this.#maxBatchSize && this.#isHttpEndpoint()) {
      void this.flush();
    }
  }

  recordHistogram(name: string, value: number, labels: Readonly<Record<string, string>>): void {
    if (this.#metrics.length >= this.#maxBatchSize) {
      this.#metrics.shift();
    }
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
    if (this.#metrics.length >= this.#maxBatchSize && this.#isHttpEndpoint()) {
      void this.flush();
    }
  }

  incrementCounter(name: string, value: number, labels: Readonly<Record<string, string>>): void {
    if (this.#metrics.length >= this.#maxBatchSize) {
      this.#metrics.shift();
    }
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
    if (this.#metrics.length >= this.#maxBatchSize && this.#isHttpEndpoint()) {
      void this.flush();
    }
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
    if (this.#logs.length >= this.#maxBatchSize && this.#isHttpEndpoint()) {
      void this.flush();
    }
  }

  async flush(): Promise<void> {
    if (!this.#isHttpEndpoint()) {
      this.#spans.length = 0;
      this.#metrics.length = 0;
      this.#logs.length = 0;
      await this.#flushChain;
      return;
    }

    const spans = this.#spans.splice(0);
    const metrics = this.#metrics.splice(0);
    const logs = this.#logs.splice(0);
    if (spans.length === 0 && metrics.length === 0 && logs.length === 0) {
      await this.#flushChain;
      return;
    }

    const payload = { spans, metrics, logs };
    const previous = this.#flushChain;
    const next = (async (): Promise<void> => {
      try {
        await previous;
      } catch {
        // Keep flush queue healthy across export failures.
      }
      await this.#sendPayload(payload);
    })();
    this.#flushChain = next;
    await next;
  }

  async dispose(): Promise<void> {
    if (this.#flushTimer !== undefined) {
      clearInterval(this.#flushTimer);
      this.#flushTimer = undefined;
    }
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

  #isHttpEndpoint(): boolean {
    return this.#endpoint.startsWith("http://") || this.#endpoint.startsWith("https://");
  }

  #shouldSampleSpan(span: SpanRecord): boolean {
    if (span.status === "error") {
      return true;
    }
    if (this.#sampleRate <= 0) {
      return false;
    }
    if (this.#sampleRate >= 1) {
      return true;
    }
    const digest = createHash("sha256").update(span.traceId).digest();
    const bucket = digest.readUInt32BE(0) / OtlpTelemetryAdapter.#UINT32_RANGE;
    return bucket < this.#sampleRate;
  }

  async #sendPayload(payload: {
    readonly spans: readonly SpanRecord[];
    readonly metrics: readonly MetricRecord[];
    readonly logs: readonly LogEntry[];
  }): Promise<void> {
    const body = JSON.stringify(payload);
    await this.#sendPayloadAttempt(body, 0);
  }

  async #sendPayloadAttempt(body: string, attempt: number): Promise<void> {
    if (attempt > 0) {
      const delayMs = this.#retryBaseDelayMs * 2 ** (attempt - 1);
      if (delayMs > 0) {
        await OtlpTelemetryAdapter.#sleep(delayMs);
      }
    }

    const fetchFn = this.#fetchImpl;
    try {
      const response = await fetchFn(this.#endpoint, {
        method: "POST",
        headers: this.#headers,
        body,
        signal: AbortSignal.timeout(this.#timeoutMs),
      });
      try {
        await response.body?.cancel();
      } catch {
        // Ignore stream cancellation failures.
      }
      if (response.ok) {
        return;
      }
      const statusSuffix = response.statusText.length > 0 ? ` ${response.statusText}` : "";
      const statusError = new Error(
        `OTLP telemetry export failed with HTTP ${response.status}${statusSuffix}`,
      );
      const isRetryable = response.status === 429 || response.status >= 500;
      if (!isRetryable || attempt >= this.#maxRetries) {
        this.#reportExportError(statusError);
        return;
      }
      await this.#sendPayloadAttempt(body, attempt + 1);
    } catch (error) {
      if (attempt >= this.#maxRetries) {
        this.#reportExportError(error);
        return;
      }
      await this.#sendPayloadAttempt(body, attempt + 1);
    }
  }

  #reportExportError(error: unknown): void {
    if (this.#onExportError === undefined) {
      return;
    }
    try {
      this.#onExportError(error);
    } catch {
      // Never allow telemetry error callback to disrupt request execution.
    }
  }

  static #resolveSampleRate(sampleRate: number | undefined): number {
    if (sampleRate === undefined) {
      return OtlpTelemetryAdapter.#DEFAULT_SAMPLE_RATE;
    }
    if (!Number.isFinite(sampleRate)) {
      return 1;
    }
    return Math.min(1, Math.max(0, sampleRate));
  }

  static #resolveMaxBatchSize(maxBatchSize: number | undefined): number {
    if (maxBatchSize === undefined) {
      return OtlpTelemetryAdapter.#DEFAULT_MAX_BATCH_SIZE;
    }
    if (!Number.isFinite(maxBatchSize)) {
      return OtlpTelemetryAdapter.#FALLBACK_MAX_BATCH_SIZE;
    }
    return Math.max(1, Math.floor(maxBatchSize));
  }

  static #buildHeaders(
    headers: Readonly<Record<string, string>> | undefined,
  ): Readonly<Record<string, string>> {
    const merged: Record<string, string> = {};
    let hasContentType = false;
    if (headers !== undefined) {
      for (const [key, value] of Object.entries(headers)) {
        if (key.toLowerCase() === "content-type") {
          hasContentType = true;
        }
        merged[key] = value;
      }
    }
    if (!hasContentType) {
      merged["content-type"] = "application/json";
    }
    return merged;
  }

  static async #sleep(delayMs: number): Promise<void> {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, delayMs);
    });
  }

  static #redactRecord(record: Readonly<Record<string, unknown>>): Record<string, unknown> {
    const redacted = SchemaRedactor.redactBySchema(record);
    if (typeof redacted === "object" && redacted !== null && !Array.isArray(redacted)) {
      return { ...redacted };
    }
    return {};
  }
}
