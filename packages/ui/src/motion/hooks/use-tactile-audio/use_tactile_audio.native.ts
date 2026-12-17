import { useState } from "react";

import { TactileAudioController } from "../../controllers/tactile_audio_controller.js";

import type { TactileAudioOptions } from "../../types/tactile_audio_options.js";

export function useTactileAudio(
  options: TactileAudioOptions | "none" | "subtle" | "tactile" = "none",
): TactileAudioController {
  // Tactile Web Audio synthesis is a no-op on React Native; native platforms use haptics.
  // oxlint-disable-next-line react/hook-use-state -- Controller instance is initialized once per mount and synced in place.
  const [controller] = useState<TactileAudioController>(() => new TactileAudioController(options));

  controller.sync(options);

  return controller;
}
