export interface CitedChunk {
  readonly chunkId: string;
  readonly collectionId: string;
  readonly documentId: string;
  readonly parentChunkId?: string;
  readonly content: string;
  readonly score: number;
  readonly sourceUri: string;
  readonly offset: string;
  readonly timestamp: string;
  readonly metadata: Readonly<Record<string, string | number | boolean>>;
}
