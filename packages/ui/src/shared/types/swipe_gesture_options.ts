export interface SwipeGestureOptions {
  readonly axis: "horizontal" | "vertical";
  readonly enabled?: boolean | undefined;
  readonly thresholdPx?: number | undefined;
  readonly velocityThreshold?: number | undefined;
  readonly allowPositive?: boolean | undefined;
  readonly allowNegative?: boolean | undefined;
  readonly maxOffsetPx?: number | undefined;
  readonly onSwipeMove?: ((offsetPx: number, progress: number) => void) | undefined;
  readonly onSwipeCommit?: ((direction: -1 | 1) => void) | undefined;
  readonly onSwipeCancel?: (() => void) | undefined;
}
