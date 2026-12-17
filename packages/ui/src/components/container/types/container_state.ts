import type { PresentationState } from "@voloux/ui/core";

export interface ContainerState extends PresentationState {
  readonly useSafeArea: boolean;
  readonly reducedMotion: boolean;
}
