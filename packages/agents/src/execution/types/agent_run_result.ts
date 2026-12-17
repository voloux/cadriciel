import type { TrajectoryRecord } from "../../observability-eval/index.js";
import type { C2paCredential } from "../../security-compliance/index.js";
import type { HitlApprovalTicket } from "./hitl_approval_ticket.js";

export interface AgentRunResult {
  readonly runId: string;
  readonly traceId: string;
  readonly executionPathUsed: "fast-path" | "durable";
  readonly status: "completed" | "failed" | "paused_approval" | "canceled" | "escalated";
  readonly output: string;
  readonly aiDisclosure?: string;
  readonly c2paCredential?: C2paCredential;
  readonly pendingApproval?: HitlApprovalTicket;
  readonly errorCode?: string;
  readonly errorMessage?: string;
  readonly trajectory: TrajectoryRecord;
}
