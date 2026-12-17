export interface LogEntry {
  readonly level: "debug" | "info" | "warn" | "error";
  readonly message: string;
  readonly timestampIso: string;
  readonly correlationId?: string;
  readonly traceId?: string;
  readonly spanId?: string;
  readonly layer?: string;
  readonly operation?: string;
  readonly fields: Readonly<Record<string, unknown>>;
}
