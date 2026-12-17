export interface VerificationGateResult {
  readonly gateName: string;
  readonly passed: boolean;
  readonly targetMetric: string;
  readonly observedMetric: string;
  readonly durationMs: number;
  readonly details?: Readonly<Record<string, unknown>>;
}
