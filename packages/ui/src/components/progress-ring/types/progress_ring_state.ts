import type { PresentationState } from "@voloux/ui/core";

export interface ProgressRingState extends PresentationState {
  readonly size: number;
  readonly strokeWidth: number;
  readonly center: number;
  readonly radius: number;
  readonly circumference: number;
  readonly clampedValue: number;
  readonly indeterminate: boolean;
}
