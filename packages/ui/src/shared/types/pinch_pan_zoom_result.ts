import type { PinchPanZoomHandlers } from "./pinch_pan_zoom_handlers.js";

export interface PinchPanZoomResult {
  /** Whether the app and `interaction.gestures` have the gestures switched on. */
  readonly isEnabled: boolean;
  readonly isPanning: boolean;
  readonly isPinching: boolean;
  readonly handlers: PinchPanZoomHandlers;
}
