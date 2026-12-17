import { BaseController } from "@voloux/ui/core";

import { VideoPrimitiveModel } from "../models/video_primitive_model.js";

import type { VideoPrimitiveState } from "../types/video_primitive_state.js";

export class VideoPrimitiveController extends BaseController<
  VideoPrimitiveState,
  VideoPrimitiveModel
> {
  static readonly SEEK_DRIFT_THRESHOLD = VideoPrimitiveModel.SEEK_DRIFT_THRESHOLD;

  constructor(initial?: Partial<VideoPrimitiveState>) {
    super(new VideoPrimitiveModel(initial));
  }

  static clampVolume(volume: number): number {
    return VideoPrimitiveModel.clampVolume(volume);
  }

  static shouldSeek(actualTime: number, requestedTime: number): boolean {
    return VideoPrimitiveModel.shouldSeek(actualTime, requestedTime);
  }

  static hasPoster(poster: string | undefined): boolean {
    return VideoPrimitiveModel.hasPoster(poster);
  }

  static async playSafely(el: { readonly play: () => Promise<void> }): Promise<void> {
    try {
      await el.play();
    } catch {
      // Ignore autoplay policy or interrupted playback rejections.
    }
  }

  static syncCaptionTracks(
    el: { readonly textTracks: Iterable<{ mode: "disabled" | "hidden" | "showing" }> },
    enabled: boolean,
  ): void {
    for (const track of el.textTracks) {
      track.mode = enabled ? "showing" : "hidden";
    }
  }
}
