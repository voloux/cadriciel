import { useCallback, useMemo } from "react";

import { useHaptics, useTactileAudio } from "@voloux/ui/motion";
import { useVolouxConfig } from "@voloux/ui/surface";

import type { HapticEvent } from "@voloux/ui/motion";

import type { TactileFeedbackResult } from "../../shared/types/tactile_feedback_result.js";

export function useTactileFeedback(): TactileFeedbackResult {
  const config = useVolouxConfig();
  const haptics = useHaptics(config.interaction.haptics);
  const audio = useTactileAudio(config.interaction.audio);

  const trigger = useCallback(
    (event: HapticEvent): void => {
      haptics.trigger(event);
      audio.play(event);
    },
    [audio, haptics],
  );

  const cancel = useCallback((): void => {
    haptics.cancel();
  }, [haptics]);

  return useMemo(() => ({ trigger, cancel }), [cancel, trigger]);
}
