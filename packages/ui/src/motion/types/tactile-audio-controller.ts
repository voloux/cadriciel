import type { HapticEvent } from "./haptic-event.js";

export interface TactileAudioController {
  readonly play: (event?: HapticEvent) => void;
}
