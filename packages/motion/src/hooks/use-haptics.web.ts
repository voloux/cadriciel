import { useCallback, useMemo } from "react";

import type { HapticEvent } from "../types/haptic-event.js";
import type { HapticsController } from "../types/haptics-controller.js";
import type { HapticsOptions } from "../types/haptics-options.js";

const BASE_PATTERNS: Record<HapticEvent, readonly number[]> = {
  selection: [8],
  impactLight: [14],
  impactMedium: [24],
  success: [12, 36, 18],
  warningError: [28, 32, 28, 32, 36],
};

const INTENSITY_MULTIPLIERS: Record<"subtle" | "standard" | "crisp", number> = {
  subtle: 0.6,
  standard: 1,
  crisp: 1.35,
};

function scalePattern(
  pattern: readonly number[],
  intensity: "subtle" | "standard" | "crisp",
): number[] {
  const multiplier = INTENSITY_MULTIPLIERS[intensity];
  const scaled: number[] = [];

  for (const duration of pattern) {
    scaled.push(Math.max(1, Math.round(duration * multiplier)));
  }

  return scaled;
}

export function useHaptics(options: HapticsOptions = {}): HapticsController {
  const enabled = options.enabled ?? true;
  const intensity = options.intensity ?? "standard";

  const trigger = useCallback(
    (event: HapticEvent): void => {
      if (!enabled) {
        return;
      }

      if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
        return;
      }

      navigator.vibrate(scalePattern(BASE_PATTERNS[event], intensity));
    },
    [enabled, intensity],
  );

  const cancel = useCallback((): void => {
    if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
      return;
    }

    navigator.vibrate(0);
  }, []);

  return useMemo(() => ({ trigger, cancel }), [trigger, cancel]);
}
