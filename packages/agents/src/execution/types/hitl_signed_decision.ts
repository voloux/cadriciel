export interface HitlSignedDecision {
  readonly ticketId: string;
  readonly approverUserId: string;
  readonly decision: "approved" | "edited" | "rejected";
  readonly editedArguments?: Readonly<Record<string, unknown>>;
  readonly reason?: string;
  readonly decidedAtMs: number;
  readonly signature: string;
}
