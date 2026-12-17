export interface NativeEscapeHatchOptions {
  readonly vendor: string;
  readonly operation: string;
  readonly tenantScopeAttested: true;
  readonly tenantId?: string | undefined;
  readonly auditReason?: string | undefined;
  readonly signal?: AbortSignal | undefined;
}
