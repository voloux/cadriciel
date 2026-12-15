import type { HapticEvent } from "./haptic-event.js";

export interface HapticsController {
  readonly trigger: (event: HapticEvent) => void;
  readonly cancel: () => void;
}
