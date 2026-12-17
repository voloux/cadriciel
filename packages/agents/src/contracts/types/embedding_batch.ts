export interface EmbeddingBatch {
  readonly profile: string;
  readonly snapshotId: string;
  readonly providerId: string;
  readonly vectors: ReadonlyArray<readonly number[]>;
  readonly totalTokens: number;
  readonly costUsd: number;
}
