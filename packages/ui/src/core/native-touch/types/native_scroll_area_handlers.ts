import type { NativeTouchEvent } from "./native_touch_event.js";

/** The handlers that a `ScrollView` needs to take part in touches. */
export interface NativeScrollAreaHandlers {
  readonly onTouchStart: (event: NativeTouchEvent) => void;
  readonly onTouchEnd: () => void;
  readonly onTouchCancel: () => void;
  readonly onLayout: (event: {
    readonly nativeEvent: { readonly layout: { readonly width: number; readonly height: number } };
  }) => void;
  readonly onContentSizeChange: (width: number, height: number) => void;
  readonly onScroll: (event: {
    readonly nativeEvent: {
      readonly contentOffset: { readonly x: number; readonly y: number };
      readonly contentSize: { readonly width: number; readonly height: number };
      readonly layoutMeasurement: { readonly width: number; readonly height: number };
    };
  }) => void;
}
