export interface RadioGroupState {
  readonly selectedValue: string | undefined;
  readonly selectedIndex: number;
  readonly firstEnabledIndex: number;
  readonly activeTabIndex: number;
  readonly disabledIndices: readonly number[];
  readonly hoveredIndex: number | null;
  readonly pressedIndex: number | null;
  readonly focusedIndex: number | null;
  readonly disabled: boolean;
}
