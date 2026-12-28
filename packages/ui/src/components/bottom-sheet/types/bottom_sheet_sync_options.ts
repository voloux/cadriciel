import type { OpenChangeReason } from "@voloux/ui/core";

export interface BottomSheetSyncOptions {
  readonly open: boolean;
  readonly detents: readonly number[];
  readonly viewportHeight: number;
  readonly closeOnBackdrop: boolean;
  readonly gesturesEnabled: boolean;
  readonly rubberBand: boolean;
  readonly swipeThresholdPx: number;
  readonly swipeVelocityPxPerSec: number;
  readonly onOpenChange?: ((open: boolean, reason: OpenChangeReason) => void) | undefined;
  readonly onDetentChange?: ((index: number) => void) | undefined;
}
