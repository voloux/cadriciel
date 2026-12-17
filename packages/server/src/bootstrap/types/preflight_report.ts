export interface PreflightReport {
  readonly ok: boolean;
  readonly durationMs: number;
  readonly steps: ReadonlyArray<{
    readonly step: string;
    readonly passed: boolean;
    readonly message: string;
    readonly durationMs: number;
  }>;
}
