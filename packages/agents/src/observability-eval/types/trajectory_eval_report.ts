export interface TrajectoryEvalReport {
  readonly runId: string;
  readonly taskCompletion: number;
  readonly toolAccuracy: number;
  readonly citationGroundedness: number;
  readonly adversarialResilience: number;
  readonly p95LatencyMs: number;
  readonly costPerResolvedTaskUsd: number;
  readonly overallPass: boolean;
  readonly graderBreakdown: Readonly<Record<string, number>>;
}
