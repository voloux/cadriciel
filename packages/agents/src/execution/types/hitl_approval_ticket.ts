export interface HitlApprovalTicket {
  readonly ticketId: string;
  readonly runId: string;
  readonly tenantId: string;
  readonly stepIndex: number;
  readonly callId: string;
  readonly toolId: string;
  readonly rawArguments: Readonly<Record<string, unknown>>;
  readonly impactSummary: string;
  readonly sandboxSnapshotId?: string;
  readonly status: "pending" | "approved" | "edited" | "rejected";
  readonly createdAtMs: number;
}
