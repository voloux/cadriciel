import { useState } from "react";
import { Platform, Vibration } from "react-native";

import { HapticsController } from "../../controllers/haptics_controller.js";

import type { HapticsOptions } from "../../types/haptics_options.js";

export function useHaptics(
  options: HapticsOptions | "none" | "subtle" | "standard" | "crisp" = "standard",
): HapticsController {
  // oxlint-disable-next-line react/hook-use-state -- Controller instance is initialized once per mount and synced in place.
  const [controller] = useState<HapticsController>(
    () =>
      new HapticsController(options, {
        // On iOS without expo-haptics, Vibration.vibrate() produces a fixed ~400ms buzz.
        // No-op instead of degrading every tap into a harsh buzzer.
        canTrigger: () => Platform.OS !== "ios",
        onTrigger: (_event, scaledPattern) => {
          const firstDuration = scaledPattern[0];
          if (scaledPattern.length === 1 && firstDuration !== undefined) {
            Vibration.vibrate(firstDuration);
            return;
          }
          // Android vibration patterns start with an initial wait duration before vibrating.
          Vibration.vibrate([0, ...scaledPattern]);
        },
        onCancel: () => {
          if (Platform.OS === "ios") {
            return;
          }
          Vibration.cancel();
        },
      }),
  );

  controller.sync(options);

  return controller;
}
