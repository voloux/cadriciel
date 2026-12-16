import { useCallback, useMemo, useRef } from "react";
import { Platform, Vibration } from "react-native";

import type { HapticEvent } from "../types/haptic-event.js";
import type { HapticsController } from "../types/haptics-controller.js";
import type { HapticsOptions } from "../types/haptics-options.js";

const BASE_PATTERNS: Record<HapticEvent, readonly number[]> = {
  selection: [8],
  impactLight: [14],
  impactMedium: [24],
  impactHeavy: [36],
  dragStart: [16, 18, 12],
  dragMove: [6],
  snap: [10, 14, 10],
  boundary: [22, 24, 22],
  success: [12, 36, 18],
  warningError: [28, 32, 28, 32, 36],
};

const INTENSITY_MULTIPLIERS: Record<"subtle" | "standard" | "crisp", number> = {
  subtle: 0.6,
  standard: 1,
  crisp: 1.35,
};

function isContinuousEvent(event: HapticEvent): boolean {
  return event === "selection" || event === "dragMove";
}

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

export function useHaptics(
  options: HapticsOptions | "none" | "subtle" | "standard" | "crisp" = "standard",
): HapticsController {
  const intensity = typeof options === "string" ? options : (options.intensity ?? "standard");
  const minIntervalMs = Math.max(
    0,
    typeof options === "string" ? 32 : (options.minIntervalMs ?? 32),
  );
  const lastContinuousAtRef = useRef<number>(Number.NEGATIVE_INFINITY);

  const trigger = useCallback(
    (event: HapticEvent): void => {
      if (intensity === "none") {
        return;
      }

      // On iOS without expo-haptics, Vibration.vibrate() produces a fixed ~400ms buzz.
      // No-op instead of degrading every tap into a harsh buzzer.
      if (Platform.OS === "ios") {
        return;
      }

      if (isContinuousEvent(event)) {
        const now = Date.now();
        if (minIntervalMs > 0 && now - lastContinuousAtRef.current < minIntervalMs) {
          return;
        }
        lastContinuousAtRef.current = now;
      }

      const scaled = scalePattern(BASE_PATTERNS[event], intensity);
      const firstDuration = scaled[0];

      if (scaled.length === 1 && firstDuration !== undefined) {
        Vibration.vibrate(firstDuration);
        return;
      }

      // Android vibration patterns start with an initial wait duration before vibrating.
      Vibration.vibrate([0, ...scaled]);
    },
    [intensity, minIntervalMs],
  );

  const cancel = useCallback((): void => {
    if (Platform.OS === "ios") {
      return;
    }
    Vibration.cancel();
  }, []);

  return useMemo(() => ({ trigger, cancel }), [trigger, cancel]);
}
