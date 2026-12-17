export interface SwipeDragState {
  readonly x: number;
  readonly y: number;
  readonly time: number;
  readonly startOffset: number;
  readonly pointerId: number | undefined;
  axis: "none" | "horizontal" | "vertical";
}
