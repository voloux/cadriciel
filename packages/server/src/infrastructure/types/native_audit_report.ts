export interface NativeAuditReport {
  readonly totalCallSites: number;
  readonly byVendor: Readonly<Record<string, number>>;
  readonly sites: ReadonlyArray<{
    readonly file: string;
    readonly line: number;
    readonly vendor: string;
  }>;
}
