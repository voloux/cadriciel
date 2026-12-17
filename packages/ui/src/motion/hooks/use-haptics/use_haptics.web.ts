import { useState } from "react";

import { HapticsController } from "../../controllers/haptics_controller.js";

import type { HapticsOptions } from "../../types/haptics_options.js";

export function useHaptics(
  options: HapticsOptions | "none" | "subtle" | "standard" | "crisp" = "standard",
): HapticsController {
  // oxlint-disable-next-line react/hook-use-state -- Controller instance is initialized once per mount and synced in place.
  const [controller] = useState<HapticsController>(
    () =>
      new HapticsController(options, {
        canTrigger: () => HapticsController.canVibrate(),
        onTrigger: (_event, scaledPattern) => {
          HapticsController.vibrateWeb(scaledPattern);
        },
        onCancel: () => {
          HapticsController.cancelWebVibration();
        },
      }),
  );

  controller.sync(options);

  return controller;
}
