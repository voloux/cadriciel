/** How a container places its content on React Native, and which of its sizes come from it. */
export interface NativeFlow {
  readonly axis: "row" | "column";
  /**
   * Set in the cells of a grid: whether an item fills its cell from top to bottom, which is the
   * default, or keeps its height.
   */
  readonly cell?: "filled" | "aligned" | undefined;
  /** Whether it is a block, in which inline boxes only are as wide as their content. */
  readonly isBlock: boolean;
  /** Whether the items fill the container across the axis, which is the default. */
  readonly stretches: boolean;
  /** Whether the container scrolls along the axis, where its content can then be of any length. */
  readonly scrolls: boolean;
  /** Set where items that do not fit go on in the next line: how the items of a line are aligned. */
  readonly lineAlignment?: string | undefined;
  /** Whether the container is only as wide as its content. */
  readonly hugsWidth: boolean;
  /** Whether the container is only as tall as its content. */
  readonly hugsHeight: boolean;
  /** Whether the container has a height of its own, of which its items can take a percentage. */
  readonly ownsHeight: boolean;
  /** Set where the container reads from right to left. */
  readonly direction?: "rtl" | undefined;
}
