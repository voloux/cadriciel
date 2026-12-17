import type { SwipePointerEvent } from "./swipe_pointer_event.js";

export interface SwipeGestureHandlers {
  readonly onPointerDown: (event: SwipePointerEvent) => void;
  readonly onPointerMove: (event: SwipePointerEvent) => void;
  readonly onPointerUp: (event: SwipePointerEvent) => void;
  readonly onPointerCancel: (event: SwipePointerEvent) => void;
  readonly onLostPointerCapture: (event: SwipePointerEvent) => void;
}
