import type { BoundingRect } from "@voloux/ui/core";

export interface SliderState {
  readonly value: number;
  readonly percent: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly disabled: boolean;
  readonly focused: boolean;
  readonly dragging: boolean;
  readonly thumbHovered: boolean;
  readonly trackRect: BoundingRect;
}
