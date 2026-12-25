import type { NativeTouchPoint } from "./native_touch_point.js";

/** The event that React Native sends to every view under a finger, from the innermost one outward. */
export interface NativeTouchEvent {
  readonly nativeEvent: NativeTouchPoint & {
    readonly changedTouches?: readonly NativeTouchPoint[] | undefined;
    readonly targetTouches?: readonly NativeTouchPoint[] | undefined;
  };
}
