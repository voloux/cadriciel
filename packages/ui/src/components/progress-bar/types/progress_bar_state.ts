import type { PresentationState } from "@voloux/ui/core";

export interface ProgressBarState extends PresentationState {
  readonly clampedValue: number;
  readonly clampedBuffer: number | undefined;
  readonly segmentCount: number;
  readonly trackHeight: number;
  readonly indeterminate: boolean;
}
