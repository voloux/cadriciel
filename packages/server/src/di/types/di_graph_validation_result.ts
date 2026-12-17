export interface DiGraphValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
  readonly topologicalOrder: readonly string[];
}
