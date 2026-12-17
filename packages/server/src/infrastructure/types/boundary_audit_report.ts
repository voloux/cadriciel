export interface BoundaryAuditReport {
  readonly passed: boolean;
  readonly violations: ReadonlyArray<{
    readonly file: string;
    readonly line: number;
    readonly specifier: string;
    readonly rule: string;
  }>;
}
