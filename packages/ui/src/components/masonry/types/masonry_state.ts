import type { PresentationState } from "@voloux/ui/core";

export interface MasonryState extends PresentationState {
  readonly columnCount: number;
  readonly reducedMotion: boolean;
}
