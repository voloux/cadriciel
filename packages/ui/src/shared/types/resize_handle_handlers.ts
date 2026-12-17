import type { ResizeKeyboardEvent } from "./resize_keyboard_event.js";
import type { ResizePointerEvent } from "./resize_pointer_event.js";

export interface ResizeHandleHandlers {
  readonly onPointerDown: (event: ResizePointerEvent) => void;
  readonly onPointerMove: (event: ResizePointerEvent) => void;
  readonly onPointerUp: (event: ResizePointerEvent) => void;
  readonly onPointerCancel: (event: ResizePointerEvent) => void;
  readonly onLostPointerCapture: (event: ResizePointerEvent) => void;
  readonly onKeyDown: (event: ResizeKeyboardEvent) => void;
  readonly onDoubleClick: () => void;
}
