import type { HapticEvent } from "@voloux/ui/motion";

export interface CarouselGestureContext {
  readonly gesturesEnabled: boolean;
  readonly rubberBand: boolean;
  readonly swipeThresholdPx: number;
  readonly dirSign: -1 | 1;
  readonly baseTranslatePct: number;
  readonly reducedMotion: boolean;
  readonly trackNode: unknown;
  readonly onIndexChange?: ((index: number) => void) | undefined;
  readonly onTactile?: ((event: HapticEvent) => void) | undefined;
}
