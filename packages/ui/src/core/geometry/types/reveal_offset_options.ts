export interface RevealOffsetOptions {
  readonly index: number;
  /** Height of one item, the space to the next one included. */
  readonly itemHeight: number;
  readonly viewportHeight: number;
  /** Current scroll position. It is kept while the item is visible. */
  readonly scrollTop: number;
}
