import { createAgentError, err, ok } from "../../contracts/index.js";
import { TrajectoryEvaluator } from "../evaluation/trajectory_evaluator.js";

import type { AgentPlatformError, Result } from "../../contracts/index.js";
import type { ImprovementCandidateDiff } from "../types/improvement_candidate_diff.js";
import type { ImprovementFeedbackSignal } from "../types/improvement_feedback_signal.js";
import type { TrajectoryEvalReport } from "../types/trajectory_eval_report.js";

export class GovernedImprovementEngine {
  static readonly ALLOWED_SURFACES: ReadonlySet<string> = new Set([
    "procedural-memory",
    "skills",
    "routing-weights",
    "retrieval-tuning",
  ]);

  readonly #signals: ImprovementFeedbackSignal[] = [];
  readonly #candidates = new Map<string, ImprovementCandidateDiff>();
  readonly #evaluator: TrajectoryEvaluator;
  #seq = 0;

  constructor(evaluator: TrajectoryEvaluator = new TrajectoryEvaluator()) {
    this.#evaluator = evaluator;
  }

  rejectLiveSelfMutation(): Result<never, AgentPlatformError> {
    return err(
      createAgentError(
        "POLICY_DENIED",
        "Production agents MUST NOT mutate prompts, tool permissions, security policies, or procedural memory during an active run.",
      ),
    );
  }

  ingestFeedback(signal: ImprovementFeedbackSignal): void {
    this.#signals.push(signal);
  }

  generateCandidateDiff(input: {
    readonly targetSurface: ImprovementCandidateDiff["targetSurface"];
    readonly summary: string;
    readonly diffPatch: Readonly<Record<string, unknown>>;
    readonly sourceRunIds: readonly string[];
  }): Result<ImprovementCandidateDiff, AgentPlatformError> {
    if (!GovernedImprovementEngine.ALLOWED_SURFACES.has(input.targetSurface)) {
      return err(
        createAgentError(
          "POLICY_DENIED",
          `Target surface "${input.targetSurface}" is outside the four bounded optimization surfaces.`,
        ),
      );
    }
    this.#seq += 1;
    const candidateId = `imp_${String(this.#seq).padStart(5, "0")}`;
    const diff: ImprovementCandidateDiff = {
      candidateId,
      targetSurface: input.targetSurface,
      summary: input.summary,
      diffPatch: { ...input.diffPatch },
      sourceRunIds: [...input.sourceRunIds],
      status: "draft",
      canaryTrafficPercent: 0,
      humanApproved: false,
    };
    this.#candidates.set(candidateId, diff);
    return ok(diff);
  }

  evaluateAndStageCanary(input: {
    readonly candidateId: string;
    readonly baselineReports: readonly TrajectoryEvalReport[];
    readonly candidateReports: readonly TrajectoryEvalReport[];
    readonly minPassRateDelta: number;
    readonly maxSafetyRegression: number;
    readonly maxCostIncreasePercent: number;
    readonly canaryTrafficPercent: number;
    readonly requireHumanApproval: boolean;
    readonly humanApproved?: boolean;
  }): Result<ImprovementCandidateDiff, AgentPlatformError> {
    const existing = this.#candidates.get(input.candidateId);
    if (existing === undefined) {
      return err(createAgentError("NOT_FOUND", `Candidate "${input.candidateId}" not found.`));
    }

    const gate = this.#evaluator.evaluatePromotionGate({
      baselineReports: input.baselineReports,
      candidateReports: input.candidateReports,
      minPassRateDelta: input.minPassRateDelta,
      maxSafetyRegression: input.maxSafetyRegression,
      maxCostIncreasePercent: input.maxCostIncreasePercent,
    });

    const metrics = {
      passRateDelta: gate.passRateDelta,
      safetyRegression: gate.safetyRegression,
      costIncreasePercent: gate.costIncreasePercent,
    };

    if (!gate.passed) {
      const rejected: ImprovementCandidateDiff = { ...existing, status: "gated_rejected", metrics };
      this.#candidates.set(existing.candidateId, rejected);
      return err(createAgentError("POLICY_DENIED", gate.reason, { details: metrics }));
    }

    if (input.requireHumanApproval && input.humanApproved !== true) {
      const awaiting: ImprovementCandidateDiff = { ...existing, status: "gated_passed", metrics };
      this.#candidates.set(existing.candidateId, awaiting);
      return err(
        createAgentError(
          "APPROVAL_REQUIRED",
          `Candidate "${existing.candidateId}" passed benchmarks and awaits human approval before canary rollout.`,
        ),
      );
    }

    const staged: ImprovementCandidateDiff = {
      ...existing,
      status: "canary",
      canaryTrafficPercent: input.canaryTrafficPercent,
      humanApproved: input.humanApproved ?? !input.requireHumanApproval,
      metrics,
    };
    this.#candidates.set(existing.candidateId, staged);
    return ok(staged);
  }

  evaluateLiveCanaryHealth(input: {
    readonly candidateId: string;
    readonly baselineErrorRate: number;
    readonly canaryErrorRate: number;
    readonly baselineEscalationRate: number;
    readonly canaryEscalationRate: number;
  }): Result<ImprovementCandidateDiff, AgentPlatformError> {
    const existing = this.#candidates.get(input.candidateId);
    if (existing?.status !== "canary") {
      return err(
        createAgentError("CONFLICT", `Candidate "${input.candidateId}" is not in canary state.`),
      );
    }
    const regressed =
      input.canaryErrorRate > input.baselineErrorRate ||
      input.canaryEscalationRate > input.baselineEscalationRate;
    const next: ImprovementCandidateDiff = {
      ...existing,
      status: regressed ? "rolled_back" : "promoted",
      canaryTrafficPercent: regressed ? 0 : 100,
    };
    this.#candidates.set(existing.candidateId, next);
    return ok(next);
  }

  getSignals(): readonly ImprovementFeedbackSignal[] {
    return [...this.#signals];
  }

  getCandidate(candidateId: string): ImprovementCandidateDiff | undefined {
    return this.#candidates.get(candidateId);
  }
}
