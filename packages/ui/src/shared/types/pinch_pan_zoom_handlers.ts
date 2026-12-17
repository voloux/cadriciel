import type { PinchPanPointerEvent } from "./pinch_pan_pointer_event.js";
import type { PinchPanWheelEvent } from "./pinch_pan_wheel_event.js";

export interface PinchPanZoomHandlers {
  readonly onPointerDown: (event: PinchPanPointerEvent) => void;
  readonly onPointerMove: (event: PinchPanPointerEvent) => void;
  readonly onPointerUp: (event: PinchPanPointerEvent) => void;
  readonly onPointerCancel: (event: PinchPanPointerEvent) => void;
  readonly onLostPointerCapture: (event: PinchPanPointerEvent) => void;
  readonly onWheel: (event: PinchPanWheelEvent) => void;
}
