import type { SwipeDirection } from "@voloux/ui/primitives";

import type { SwipeGestureHandlers } from "./swipe_gesture_handlers.js";

export interface SwipeGestureResult {
  readonly offsetPx: number;
  readonly isSwiping: boolean;
  readonly direction: -1 | 0 | 1;
  readonly handlers: SwipeGestureHandlers;
  /** For the `swipeDirections` of the `Box` with the handlers. */
  readonly swipeDirections: readonly SwipeDirection[] | undefined;
  /** The CSS `touch-action` of the element with the handlers. */
  readonly touchAction: string | undefined;
}
