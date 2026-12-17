export interface ImprovementFeedbackSignal {
  readonly runId: string;
  readonly tenantId: string;
  readonly source:
    | "hitl-edits"
    | "user-ratings"
    | "verifier-results"
    | "tool-errors"
    | "escalations";
  readonly score: number;
  readonly detail: string;
  readonly timestampIso: string;
}
