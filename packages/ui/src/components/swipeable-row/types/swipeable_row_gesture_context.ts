import type { HapticEvent } from "@voloux/ui/motion";

import type { SwipeAction } from "./swipe_action.js";

export interface SwipeableRowGestureContext {
  readonly gesturesEnabled: boolean;
  readonly isDisabled: boolean;
  readonly isRtl: boolean;
  readonly dirSign: -1 | 1;
  readonly leadingActions: readonly SwipeAction[];
  readonly trailingActions: readonly SwipeAction[];
  readonly thresholdPx: number;
  readonly velocityThreshold: number;
  readonly rubberBand: boolean;
  readonly reducedMotion: boolean;
  readonly contentNode: unknown;
  readonly onSwipeCommit?: ((direction: "positive" | "negative") => void) | undefined;
  readonly onTactile?: ((event: HapticEvent) => void) | undefined;
}
