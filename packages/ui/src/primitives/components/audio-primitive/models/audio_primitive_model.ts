import { BaseModel } from "@voloux/ui/core";

import type { AudioPrimitiveState } from "../types/audio_primitive_state.js";

export class AudioPrimitiveModel extends BaseModel<AudioPrimitiveState> {
  static readonly SEEK_DRIFT_THRESHOLD = 0.5;

  constructor(initial?: Partial<AudioPrimitiveState>) {
    super({
      playing: initial?.playing ?? false,
      muted: initial?.muted ?? false,
      volume: AudioPrimitiveModel.clampVolume(initial?.volume ?? 1),
      currentTime: initial?.currentTime ?? 0,
    });
  }

  static clampVolume(volume: number): number {
    return Math.max(0, Math.min(1, volume));
  }

  static shouldSeek(actualTime: number, requestedTime: number): boolean {
    return Math.abs(actualTime - requestedTime) > AudioPrimitiveModel.SEEK_DRIFT_THRESHOLD;
  }
}
