import { useContext, useState } from "react";

import { ElectronAdapterContext, ElectronBridgeController } from "@voloux/ui/core";

import { HapticsController } from "../../controllers/haptics_controller.js";

import type { HapticsOptions } from "../../types/haptics_options.js";

export function useHaptics(
  options: HapticsOptions | "none" | "subtle" | "standard" | "crisp" = "standard",
): HapticsController {
  const adapter = useContext(ElectronAdapterContext);

  // oxlint-disable-next-line react/hook-use-state -- Bridge controller is initialized once per mount and synced in place.
  const [bridge] = useState<ElectronBridgeController>(() => new ElectronBridgeController(adapter));
  bridge.syncAdapter(adapter);

  // oxlint-disable-next-line react/hook-use-state -- Haptics controller is initialized once per mount and synced in place.
  const [controller] = useState<HapticsController>(
    () =>
      new HapticsController(options, {
        onTrigger: (event, scaledPattern) => {
          if (bridge.performHapticFeedback(event)) {
            return;
          }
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
