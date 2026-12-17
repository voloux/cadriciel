import type { PresentationState } from "@voloux/ui/core";
import type { SurfaceEmphasis, SurfaceTier } from "@voloux/ui/surface";

export interface StickyHeaderState extends PresentationState {
  readonly threshold: number;
  readonly hideOnScroll: boolean;
  readonly hasControlledOffset: boolean;
  readonly scrollProgress: number;
  readonly isPinned: boolean;
  readonly controlledLastOffset: number;
  readonly controlledHidden: boolean;
  readonly windowHidden: boolean;
  readonly isHidden: boolean;
  readonly resolvedTier: SurfaceTier;
  readonly resolvedEmphasis: SurfaceEmphasis;
  readonly reducedMotion: boolean;
  readonly resolvedPadding: number;
  readonly useSafeArea: boolean;
}
