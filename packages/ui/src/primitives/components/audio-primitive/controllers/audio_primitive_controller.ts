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

  /**
   * Starts the playback. Calls `onRefusal` if the browser does not allow it without a press, or
   * cannot play the file.
   */
  static async playSafely(
    el: { readonly play: () => Promise<void> },
    onRefusal?: () => void,
  ): Promise<void> {
    try {
      await el.play();
    } catch (error: unknown) {
      // A start also fails when a pause or another file comes before it, which is no refusal.
      if (
        error instanceof Error &&
        (error.name === "NotAllowedError" || error.name === "NotSupportedError")
      ) {
        onRefusal?.();
      }
    }
  }
}
