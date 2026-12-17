import { BaseController } from "@voloux/ui/core";

import { AudioPrimitiveModel } from "../models/audio_primitive_model.js";

import type { AudioPrimitiveState } from "../types/audio_primitive_state.js";

export class AudioPrimitiveController extends BaseController<
  AudioPrimitiveState,
  AudioPrimitiveModel
> {
  static readonly SEEK_DRIFT_THRESHOLD = AudioPrimitiveModel.SEEK_DRIFT_THRESHOLD;

  constructor(initial?: Partial<AudioPrimitiveState>) {
    super(new AudioPrimitiveModel(initial));
  }

  static clampVolume(volume: number): number {
    return AudioPrimitiveModel.clampVolume(volume);
  }

  static shouldSeek(actualTime: number, requestedTime: number): boolean {
    return AudioPrimitiveModel.shouldSeek(actualTime, requestedTime);
  }

  static async playSafely(el: { readonly play: () => Promise<void> }): Promise<void> {
    try {
      await el.play();
    } catch {
      // Ignore autoplay policy or interrupted playback rejections.
    }
  }
}
