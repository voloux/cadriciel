import type { PressRippleItem } from "./press_ripple_item.js";
import type { RippleTriggerEvent } from "./ripple_trigger_event.js";

export interface PressRippleResult {
  readonly ripples: readonly PressRippleItem[];
  readonly triggerRipple: (event?: RippleTriggerEvent) => void;
}
