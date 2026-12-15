export interface FocusableMenuMap {
  readonly itemIndexToFocusable: ReadonlyMap<number, number>;
  readonly focusableToItemIndex: readonly number[];
  readonly disabledFocusableIndices: readonly number[];
  readonly labels: readonly string[];
}
