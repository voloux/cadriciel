export interface FinOpsEntry {
  readonly entryId: string;
  readonly tenantId: string;
  readonly costCenter: string;
  readonly workspaceId: string;
  readonly agentId: string;
  readonly runId: string;
  readonly resourceType:
    | "inference_tokens"
    | "embeddings"
    | "microvm_compute_sec"
    | "webrtc_session_min"
    | "external_api_call";
  readonly quantity: number;
  readonly costUsd: number;
  readonly timestampIso: string;
}
