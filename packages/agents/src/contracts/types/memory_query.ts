import type { MemoryTier } from "./memory_tier.js";

export interface MemoryQuery {
  readonly tenantId: string;
  readonly workspaceId?: string;
  readonly userId?: string;
  readonly agentId?: string;
  readonly namespace?: string;
  readonly tiers?: readonly MemoryTier[];
  readonly textQuery?: string;
  readonly asOfEpochMs?: number;
  readonly includeSuperseded?: boolean;
  readonly limit?: number;
}
