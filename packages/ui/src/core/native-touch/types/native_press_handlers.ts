import type { NativeTouchEvent } from "./native_touch_event.js";

/** Handlers for a `Pressable` of React Native, next to its own ones. */
export interface NativePressHandlers {
  readonly onTouchStart: (event: NativeTouchEvent) => void;
  readonly onTouchMove: (event: NativeTouchEvent) => void;
  readonly onTouchEnd: (event: NativeTouchEvent) => void;
  readonly onTouchCancel: () => void;
}
