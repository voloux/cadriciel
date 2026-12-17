export interface TraceHeaders {
  readonly traceparent: string;
  readonly tracestate?: string;
  readonly baggage?: string;
  readonly "x-correlation-id": string;
  readonly "x-tenant-id"?: string;
  readonly "x-deadline-ms"?: string;
  readonly "grpc-timeout"?: string;
}
