export interface ContextMenuActionMeta {
  readonly itemToFocusable: ReadonlyMap<number, number>;
  readonly focusableToItem: readonly number[];
  readonly disabledIndices: readonly number[];
}
