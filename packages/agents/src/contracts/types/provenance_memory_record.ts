import type { MemoryTier } from "./memory_tier.js";

export interface ProvenanceMemoryRecord {
  readonly id: string;
  readonly tier: MemoryTier;
  readonly tenantId: string;
  readonly workspaceId?: string;
  readonly userId?: string;
  readonly agentId?: string;
  readonly namespace?: string;
  readonly entityKey?: string;
  readonly content: string;
  readonly originRunId: string;
  readonly sourceType: "conversation" | "tool_output" | "consolidation" | "promoted_heuristic";
  readonly confidenceScore: number;
  readonly validFrom: string;
  readonly validTo?: string;
  readonly recordedAt: string;
  readonly ttlExpiresAt?: string;
  readonly supersededById?: string;
}
