export interface CollectionState<TItem> {
  readonly items: readonly TItem[];
  readonly activeIndex: number;
  readonly hoveredId: string | null;
  readonly draggingId: string | null;
  readonly dropIndex: number;
}
