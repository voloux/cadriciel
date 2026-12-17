export interface SpanRecord {
  readonly traceId: string;
  readonly spanId: string;
  readonly parentSpanId?: string;
  readonly name: string;
  readonly layer: string;
  readonly operation: string;
  readonly startMonotonicMs: number;
  readonly durationMs: number;
  readonly status: "ok" | "error";
  readonly faultClass?: string;
  readonly attributes: Readonly<Record<string, string | number | boolean>>;
  readonly exceptionMessage?: string;
  readonly exceptionStack?: string;
}
