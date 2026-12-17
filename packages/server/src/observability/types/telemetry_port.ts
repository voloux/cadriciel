import type { LogEntry } from "./log_entry.js";
import type { MetricRecord } from "./metric_record.js";
import type { SpanRecord } from "./span_record.js";

export interface TelemetryPort {
  readonly name: string;
  readonly recordSpan: (span: SpanRecord) => void;
  readonly recordHistogram: (
    name: string,
    value: number,
    labels: Readonly<Record<string, string>>,
  ) => void;
  readonly incrementCounter: (
    name: string,
    value: number,
    labels: Readonly<Record<string, string>>,
  ) => void;
  readonly log: (entry: LogEntry) => void;
  readonly flush: () => Promise<void>;
  readonly dispose: () => Promise<void>;
  readonly getSpans?: () => readonly SpanRecord[];
  readonly getMetrics?: () => readonly MetricRecord[];
  readonly getLogs?: () => readonly LogEntry[];
}
