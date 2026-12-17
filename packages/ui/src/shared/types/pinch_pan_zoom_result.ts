import type { PinchPanZoomHandlers } from "./pinch_pan_zoom_handlers.js";

export interface PinchPanZoomResult {
  readonly isPanning: boolean;
  readonly isPinching: boolean;
  readonly handlers: PinchPanZoomHandlers;
}
