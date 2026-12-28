import type { BoundingRect } from "@voloux/ui/core";

export interface OverflowMeasureResult {
  /** How many items fit. At least one, unless the options say how narrow it may get. */
  readonly visibleCount: number;
  /** Whether even the first item is too wide for the room there is, so that it has to shrink. */
  readonly isTight: boolean;
  /** For the `onMeasure` of a `MeasuredView` as wide as the room there is. */
  readonly measureContainer: (rect: BoundingRect) => void;
  /** For the `onMeasure` of a `MeasuredView` around the item, or around the fixed element. */
  readonly measureItem: (key: string, rect: BoundingRect) => void;
}
