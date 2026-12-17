export interface PaginatedResult<TRecord> {
  readonly items: readonly TRecord[];
  readonly nextCursor: string | null;
  readonly hasMore: boolean;
}
