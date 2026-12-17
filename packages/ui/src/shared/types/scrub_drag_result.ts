import type { ScrubDragHandlers } from "./scrub_drag_handlers.js";

export interface ScrubDragResult {
  readonly isScrubbing: boolean;
  readonly handlers: ScrubDragHandlers;
  readonly startHoldRepeat: (stepFn: () => void) => void;
  readonly stopHoldRepeat: () => void;
}
