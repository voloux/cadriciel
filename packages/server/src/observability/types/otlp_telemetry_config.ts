export interface OtlpTelemetryConfig {
  readonly endpoint: string;
  readonly sampleRate?: number;
  readonly maxBatchSize?: number;
  readonly headers?: Readonly<Record<string, string>>;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly retryBaseDelayMs?: number;
  readonly flushIntervalMs?: number;
  readonly fetchImpl?: typeof fetch;
  readonly onExportError?: (error: unknown) => void;
  readonly unboundedLabels?: readonly string[] | ReadonlySet<string>;
  readonly maxLabelValueLength?: number;
}
