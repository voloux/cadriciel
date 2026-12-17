import type { CanonicalMessage } from "../../contracts/index.js";

export interface CompactionResult {
  readonly messages: readonly CanonicalMessage[];
  readonly estimatedTokensBefore: number;
  readonly estimatedTokensAfter: number;
  readonly externalizedUris: readonly string[];
  readonly compactedTurnCount: number;
}
