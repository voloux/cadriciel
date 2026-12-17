import type { BoundingRect } from "@voloux/ui/core";

export interface RangeSliderState {
  readonly low: number;
  readonly high: number;
  readonly lowPercent: number;
  readonly highPercent: number;
  readonly mergedTooltips: boolean;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly minGap: number;
  readonly disabled: boolean;
  readonly focusedThumb: 0 | 1 | null;
  readonly activeThumb: 0 | 1 | null;
  readonly hoveredThumb: 0 | 1 | null;
  readonly isPanning: boolean;
  readonly trackRect: BoundingRect;
}
