import { BaseModel } from "@voloux/ui/core";

import type { VideoPrimitiveState } from "../types/video_primitive_state.js";

export class VideoPrimitiveModel extends BaseModel<VideoPrimitiveState> {
  static readonly SEEK_DRIFT_THRESHOLD = 0.5;

  constructor(initial?: Partial<VideoPrimitiveState>) {
    super({
      playing: initial?.playing ?? false,
      muted: initial?.muted ?? false,
      volume: VideoPrimitiveModel.clampVolume(initial?.volume ?? 1),
      currentTime: initial?.currentTime ?? 0,
      captionsEnabled: initial?.captionsEnabled ?? false,
    });
  }

  static clampVolume(volume: number): number {
    return Math.max(0, Math.min(1, volume));
  }

  static shouldSeek(actualTime: number, requestedTime: number): boolean {
    return Math.abs(actualTime - requestedTime) > VideoPrimitiveModel.SEEK_DRIFT_THRESHOLD;
  }

  static hasPoster(poster: string | undefined): boolean {
    return poster !== undefined && poster.length > 0;
  }
}
