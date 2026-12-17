import type {
  CanonicalMessage,
  CitedChunk,
  PolicyDecision,
  ToolExecutionResult,
} from "../../contracts/index.js";

export interface RunCheckpoint {
  readonly runId: string;
  readonly traceId: string;
  readonly tenantId: string;
  readonly agentName: string;
  readonly stepIndex: number;
  readonly messages: readonly CanonicalMessage[];
  readonly toolResults: readonly ToolExecutionResult[];
  readonly policyDecisions: readonly PolicyDecision[];
  readonly retrievedChunks: readonly CitedChunk[];
  readonly costAccumulatedUsd: number;
  readonly activeSkills: readonly string[];
  readonly sandboxSnapshotId?: string;
  readonly pendingApprovalTicketId?: string;
  readonly waitUntilEpochMs?: number;
  readonly waitingForSignal?: string;
  readonly status:
    | "running"
    | "paused_approval"
    | "waiting_signal"
    | "completed"
    | "failed"
    | "canceled"
    | "escalated";
  readonly finalOutput?: string;
  readonly updatedAtMs: number;
}
