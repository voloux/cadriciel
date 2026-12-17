export interface OtelGenAiSpan {
  readonly traceId: string;
  readonly spanId: string;
  readonly parentSpanId?: string;
  readonly name: "invoke_agent" | "chat" | "execute_tool" | "embeddings";
  readonly startTimeMs: number;
  readonly endTimeMs: number;
  readonly status: "ok" | "error";
  readonly attributes: Readonly<Record<string, string | number | boolean>>;
  readonly events: ReadonlyArray<{
    readonly name: string;
    readonly timestampMs: number;
    readonly attributes: Readonly<Record<string, string | number | boolean>>;
  }>;
}
