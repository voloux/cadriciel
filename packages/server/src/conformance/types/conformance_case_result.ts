export interface ConformanceCaseResult {
  readonly name: string;
  readonly passed: boolean;
  readonly detail?: string;
}
