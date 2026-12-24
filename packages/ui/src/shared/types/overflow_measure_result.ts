import type { BoundingRect } from "@voloux/ui/core";

export interface OverflowMeasureResult {
  /** How many items fit. At least one, which then has to shrink if it is too wide. */
  readonly visibleCount: number;
  /** For the `onMeasure` of a `MeasuredView` as wide as the room there is. */
  readonly measureContainer: (rect: BoundingRect) => void;
  /** For the `onMeasure` of a `MeasuredView` around the item, or around the fixed element. */
  readonly measureItem: (key: string, rect: BoundingRect) => void;
}
