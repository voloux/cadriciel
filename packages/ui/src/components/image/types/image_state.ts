import type { PresentationState } from "@voloux/ui/core";

export interface ImageState extends PresentationState {
  readonly src: string;
  readonly loadedSrc: string | null;
  readonly erroredSrc: string | null;
  readonly hasError: boolean;
  readonly isLoaded: boolean;
  readonly showShimmer: boolean;
  readonly hovered: boolean;
  readonly pressed: boolean;
  readonly focused: boolean;
  readonly reducedMotion: boolean;
  readonly interactive: boolean;
}
