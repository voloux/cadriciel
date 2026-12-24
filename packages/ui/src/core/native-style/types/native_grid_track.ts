/** One column of a grid: a share of the free width, a percentage, a pixel width, or its content's. */
export interface NativeGridTrack {
  readonly kind: "flex" | "percent" | "fixed" | "content";
  readonly value: number;
}
