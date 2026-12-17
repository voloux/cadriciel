import type { LongPressHandlers } from "./long_press_handlers.js";

export interface LongPressResult {
  readonly isPressing: boolean;
  readonly handlers: LongPressHandlers;
}
