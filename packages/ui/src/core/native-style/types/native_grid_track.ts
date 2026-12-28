/** One column of a grid: a share of the free width, a percentage, a pixel width, or its content's. */
export interface NativeGridTrack {
  readonly kind: "flex" | "percent" | "fixed" | "content";
  readonly value: number;
  /** The least pixels of a fixed column that gives in where room is short, as in `minmax(0, 48px)`. */
  readonly minimum?: number | undefined;
}
