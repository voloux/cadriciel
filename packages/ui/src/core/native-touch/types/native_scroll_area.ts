import type { NativeScrollAreaHandlers } from "./native_scroll_area_handlers.js";

export interface NativeScrollArea {
  /** `false` while something inside follows the finger. */
  readonly scrollEnabled: boolean;
  readonly handlers: NativeScrollAreaHandlers;
}
