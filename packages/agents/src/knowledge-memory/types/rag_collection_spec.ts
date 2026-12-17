export interface RagCollectionSpec {
  readonly collectionId: string;
  readonly embeddingProfile: string;
  readonly embeddingSnapshotId: string;
  readonly mode: "auto-inject" | "agentic-tool";
  readonly enforceDocumentAcl: boolean;
  readonly requireCitations: boolean;
  readonly aclCacheTtlMs?: number;
}
