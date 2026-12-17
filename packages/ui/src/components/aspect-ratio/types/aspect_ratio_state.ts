import type { PresentationState } from "@voloux/ui/core";

export interface AspectRatioState extends PresentationState {
  readonly safeRatio: number;
  readonly resolvedRadius: number;
  readonly reducedMotion: boolean;
}
