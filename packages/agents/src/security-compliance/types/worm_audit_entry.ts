export interface WormAuditEntry {
  readonly seq: number;
  readonly id: string;
  readonly timestampIso: string;
  readonly tenantId: string;
  readonly runId?: string;
  readonly actorNhi: string;
  readonly subjectUserId?: string;
  readonly eventType:
    | "ingress"
    | "policy_decision"
    | "model_invocation"
    | "tool_action"
    | "hitl_approval"
    | "a2a_handoff"
    | "kill_switch"
    | "mcp_quarantine"
    | "erasure";
  readonly payloadSha256: string;
  readonly summary: string;
  readonly retentionUntilIso: string;
  readonly previousHash: string;
  readonly entryHash: string;
  readonly signature?: string;
}
