import type { LongPressPointerEvent } from "./long_press_pointer_event.js";

export interface LongPressHandlers {
  readonly onPointerDown: (event: LongPressPointerEvent) => void;
  readonly onPointerMove: (event: LongPressPointerEvent) => void;
  readonly onPointerUp: (event: LongPressPointerEvent) => void;
  readonly onPointerCancel: (event: LongPressPointerEvent) => void;
  readonly onPointerLeave: () => void;
}
