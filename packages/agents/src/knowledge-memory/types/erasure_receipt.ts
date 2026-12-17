export interface ErasureReceipt {
  readonly tenantId: string;
  readonly userId?: string;
  readonly erasedEpisodicCount: number;
  readonly erasedSemanticCount: number;
  readonly erasedScratchpadCount: number;
  readonly completedAtIso: string;
}
