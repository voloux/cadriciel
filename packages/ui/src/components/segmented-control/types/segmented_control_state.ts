export interface SegmentedControlState {
  readonly selectedValue: string | undefined;
  readonly selectedIndex: number;
  readonly tabTargetIndex: number;
  readonly disabledIndices: readonly number[];
  readonly hoveredIndex: number | null;
  readonly pressedIndex: number | null;
  readonly focusedIndex: number | null;
  readonly disabled: boolean;
}
