export interface EdgeScrollOptions {
  readonly axis: "x" | "y";
  /** Where the pointer is along the axis, in pixels from the edge of the window. */
  readonly pointerPos: number;
  /** How close to an edge the area begins to scroll, in pixels. Zero switches scrolling off. */
  readonly edgePx: number;
  /** Runs after each step, as the pointer is above another part of the content then. */
  readonly onScroll: () => void;
}
