export interface PolicyDecision {
  readonly effect: "allow" | "deny" | "require_approval" | "redact";
  readonly ruleId: string;
  readonly reason: string;
  readonly redactedPayload?: unknown;
}
