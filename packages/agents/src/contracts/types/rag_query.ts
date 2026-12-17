export interface RagQuery {
  readonly collectionId: string;
  readonly queryText: string;
  readonly queryVector?: readonly number[];
  readonly metadataFilters?: Readonly<Record<string, string | number | boolean>>;
  readonly topK?: number;
  readonly rerankTopN?: number;
  readonly enableGraphTraversal?: boolean;
}
