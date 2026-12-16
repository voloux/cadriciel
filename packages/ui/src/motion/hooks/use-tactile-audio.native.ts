import { useCallback, useMemo } from "react";

import type { HapticEvent } from "../types/haptic-event.js";
import type { TactileAudioController } from "../types/tactile-audio-controller.js";
import type { TactileAudioOptions } from "../types/tactile-audio-options.js";

export function useTactileAudio(
  _options: TactileAudioOptions | "none" | "subtle" | "tactile" = "none",
): TactileAudioController {
  const play = useCallback((_event: HapticEvent = "selection"): void => {
    // Tactile Web Audio synthesis is a no-op on React Native; native platforms use haptics.
  }, []);

  return useMemo(() => ({ play }), [play]);
}
