import type { DoubleTapEvent } from "./double_tap_event.js";

export interface DoubleTapResult {
  readonly handleTap: (event: DoubleTapEvent) => void;
}
