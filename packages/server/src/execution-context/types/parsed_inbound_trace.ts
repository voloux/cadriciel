export interface ParsedInboundTrace {
  readonly traceId: string;
  readonly parentSpanId?: string;
  readonly spanId: string;
  readonly traceFlags: string;
  readonly tracestate?: string;
  readonly baggage?: ReadonlyMap<string, string>;
  readonly correlationId: string;
  readonly tenantId: string | null;
  readonly timeoutMs: number;
}
