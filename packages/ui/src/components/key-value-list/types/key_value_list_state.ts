export interface KeyValueListState {
  readonly itemCount: number;
  readonly columns: 1 | 2 | 3 | 4;
  readonly dividers: boolean;
  readonly hoveredCopyKey: string | null;
  readonly focusedCopyKey: string | null;
}
