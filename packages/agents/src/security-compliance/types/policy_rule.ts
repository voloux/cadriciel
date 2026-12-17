import type {
  PolicyCheckpoint,
  PolicyDecision,
  PolicyEvaluationContext,
} from "../../contracts/index.js";

export interface PolicyRule {
  readonly id: string;
  readonly checkpoints: readonly PolicyCheckpoint[];
  readonly priority: number;
  readonly evaluate: (ctx: PolicyEvaluationContext) => PolicyDecision | null;
}
