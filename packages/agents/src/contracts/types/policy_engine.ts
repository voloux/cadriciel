import type { PolicyDecision } from "./policy_decision.js";
import type { PolicyEvaluationContext } from "./policy_evaluation_context.js";

export interface PolicyEngine {
  readonly evaluateCheckpoint: (ctx: PolicyEvaluationContext) => Promise<PolicyDecision>;
}
