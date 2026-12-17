import type { SwipeGestureHandlers } from "./swipe_gesture_handlers.js";

export interface SwipeGestureResult {
  readonly offsetPx: number;
  readonly isSwiping: boolean;
  readonly direction: -1 | 0 | 1;
  readonly handlers: SwipeGestureHandlers;
}
