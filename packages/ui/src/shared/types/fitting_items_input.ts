export interface FittingItemsInput {
  /** The width each item needs, in the order in which they are kept. */
  readonly itemWidths: readonly number[];
  /** The width the items may take together. */
  readonly room: number;
  readonly gap: number;
  /** The width of the button that opens the items that do not fit. */
  readonly overflowButtonWidth: number;
}
