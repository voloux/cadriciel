export interface BoundaryAuditReport {
  readonly passed: boolean;
  readonly filesScanned: number;
  readonly violations: ReadonlyArray<{
    readonly file: string;
    readonly importSpecifier: string;
    readonly rule: string;
  }>;
}
