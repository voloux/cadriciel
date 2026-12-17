import { useState } from "react";

import { AudioContextController } from "../../controllers/audio_context_controller.electron.js";
import { TactileAudioController } from "../../controllers/tactile_audio_controller.js";

import type { TactileAudioOptions } from "../../types/tactile_audio_options.js";

export function useTactileAudio(
  options: TactileAudioOptions | "none" | "subtle" | "tactile" = "none",
): TactileAudioController {
  // oxlint-disable-next-line react/hook-use-state -- Controller instance is initialized once per mount and synced in place.
  const [controller] = useState<TactileAudioController>(
    () => new TactileAudioController(options, () => AudioContextController.getSharedAudioContext()),
  );

  controller.sync(options, () => AudioContextController.getSharedAudioContext());

  return controller;
}
