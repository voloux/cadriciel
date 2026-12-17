export interface CitationVerificationReport {
  readonly valid: boolean;
  readonly citedChunkIds: readonly string[];
  readonly verifiedChunkIds: readonly string[];
  readonly unsupportedChunkIds: readonly string[];
  readonly groundednessScore: number;
}
