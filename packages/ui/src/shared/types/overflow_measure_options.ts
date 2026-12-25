export interface OverflowMeasureOptions {
  /**
   * One key per item, in the order in which they are kept. A key names what the item shows, so that
   * an item with a new label is measured again.
   */
  readonly itemKeys: readonly string[];
  /** Keys of measured elements that always stay next to the items. */
  readonly fixedKeys?: readonly string[] | undefined;
  /** The room of everything else in the container: padding, gaps, and parts of a known size. */
  readonly fixedWidth?: number | undefined;
  readonly gap: number;
  /** The width of the button that opens the items that do not fit. */
  readonly overflowButtonWidth: number;
  /**
   * How narrow the last visible item may get before it joins the others behind the button. Without
   * it, the first item always stays.
   */
  readonly minimumItemWidth?: number | undefined;
}
