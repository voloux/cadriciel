export interface ParseInboundTraceOptions {
  readonly defaultTimeoutMs?: number | undefined;
  readonly trustTenantHeader?: boolean | undefined;
  readonly strictW3cHex?: boolean | undefined;
}
