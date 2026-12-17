import type { ScrubPointerEvent } from "./scrub_pointer_event.js";

export interface ScrubDragHandlers {
  readonly onPointerDown: (event: ScrubPointerEvent) => void;
  readonly onPointerMove: (event: ScrubPointerEvent) => void;
  readonly onPointerUp: (event: ScrubPointerEvent) => void;
  readonly onPointerCancel: (event: ScrubPointerEvent) => void;
  readonly onLostPointerCapture: (event: ScrubPointerEvent) => void;
}
