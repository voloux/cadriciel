export interface SortableListState {
  readonly announcement: string;
  readonly draggingId: string | null;
  readonly dropIndex: number | null;
  readonly hoveredItemId: string | null;
  readonly focusedItemId: string | null;
  readonly hoveredBtnKey: string | null;
  readonly focusedBtnKey: string | null;
  readonly focusRingItemId: string | null;
}
