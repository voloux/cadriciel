export interface HandoffEnvelope {
  readonly parentRunId: string;
  readonly delegationDepth: number;
  readonly visitedAgents: readonly string[];
  readonly objective: string;
  readonly artifactUris: readonly string[];
  readonly remainingBudgetUsd: number;
  readonly deadlineEpochMs: number;
  readonly attenuatedScopes: readonly string[];
}
