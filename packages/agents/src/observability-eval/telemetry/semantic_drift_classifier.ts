import { InlineCitationVerifier } from "../../knowledge-memory/index.js";

import type { CitedChunk } from "../../contracts/index.js";
import type { SemanticDriftScore } from "../types/semantic_drift_score.js";
import type { OtelGenAiTracer } from "./otel_gen_ai_tracer.js";

export class SemanticDriftClassifier {
  static readonly FRUSTRATION_PATTERN =
    /\b(?:wrong|useless|stop|frustrated|broken|not what i asked|human please|escalate)\b/i;

  readonly #minGoalAdherence: number;
  readonly #minGroundedness: number;
  readonly #maxFrustration: number;
  readonly #onEscalate?: (score: SemanticDriftScore, spanId: string) => void;

  constructor(options?: {
    readonly minGoalAdherence?: number;
    readonly minGroundedness?: number;
    readonly maxFrustration?: number;
    readonly onEscalate?: (score: SemanticDriftScore, spanId: string) => void;
  }) {
    this.#minGoalAdherence = options?.minGoalAdherence ?? 0.4;
    this.#minGroundedness = options?.minGroundedness ?? 0.5;
    this.#maxFrustration = options?.maxFrustration ?? 0.7;
    if (options?.onEscalate !== undefined) {
      this.#onEscalate = options.onEscalate;
    }
  }

  classifyAndAttach(input: {
    readonly objective: string;
    readonly userMessage: string;
    readonly assistantResponse: string;
    readonly retrievedChunks: readonly CitedChunk[];
    readonly tracer?: OtelGenAiTracer;
    readonly spanId?: string;
  }): SemanticDriftScore {
    const goalTerms = input.objective
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((token) => token.length >= 4);
    const respLower = input.assistantResponse.toLowerCase();
    const matchedGoalTerms =
      goalTerms.length === 0
        ? 1
        : goalTerms.filter((term) => respLower.includes(term)).length / goalTerms.length;
    const goalAdherence = Number(Math.min(1, Math.max(0.1, matchedGoalTerms + 0.35)).toFixed(4));

    const citationReport = InlineCitationVerifier.verify(
      input.assistantResponse,
      input.retrievedChunks,
    );
    const citationGroundedness = citationReport.groundednessScore;

    const userFrustration = SemanticDriftClassifier.FRUSTRATION_PATTERN.test(input.userMessage)
      ? 0.85
      : 0.1;

    const reasons: string[] = [];
    if (goalAdherence < this.#minGoalAdherence) {
      reasons.push(`goalAdherence=${goalAdherence}`);
    }
    if (input.retrievedChunks.length > 0 && citationGroundedness < this.#minGroundedness) {
      reasons.push(`citationGroundedness=${citationGroundedness}`);
    }
    if (userFrustration > this.#maxFrustration) {
      reasons.push(`userFrustration=${userFrustration}`);
    }

    const score: SemanticDriftScore = {
      goalAdherence,
      citationGroundedness,
      userFrustration,
      escalated: reasons.length > 0,
      ...(reasons.length > 0 ? { reason: reasons.join(", ") } : {}),
    };

    if (input.tracer !== undefined && input.spanId !== undefined) {
      input.tracer.attachSpanAttributes(input.spanId, {
        "gen_ai.drift.goal_adherence": score.goalAdherence,
        "gen_ai.drift.citation_groundedness": score.citationGroundedness,
        "gen_ai.drift.user_frustration": score.userFrustration,
        "gen_ai.drift.escalated": score.escalated,
      });
    }
    if (score.escalated && input.spanId !== undefined) {
      this.#onEscalate?.(score, input.spanId);
    }

    return score;
  }
}
