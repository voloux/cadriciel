export interface WeaverValidationReport {
  readonly passed: boolean;
  readonly checkedSpans: number;
  readonly checkedMetrics: number;
  readonly violations: readonly string[];
}
