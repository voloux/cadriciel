export interface ImprovementCandidateDiff {
  readonly candidateId: string;
  readonly targetSurface: "procedural-memory" | "skills" | "routing-weights" | "retrieval-tuning";
  readonly summary: string;
  readonly diffPatch: Readonly<Record<string, unknown>>;
  readonly sourceRunIds: readonly string[];
  readonly status:
    | "draft"
    | "gated_passed"
    | "gated_rejected"
    | "canary"
    | "promoted"
    | "rolled_back";
  readonly canaryTrafficPercent: number;
  readonly humanApproved: boolean;
  readonly metrics?: {
    readonly passRateDelta: number;
    readonly safetyRegression: number;
    readonly costIncreasePercent: number;
  };
}
