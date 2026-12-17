export interface NativeEscapeHatchOptions {
  readonly vendor: string;
  readonly operation: string;
  readonly tenantScopeAttested: true;
  readonly signal?: AbortSignal;
}
