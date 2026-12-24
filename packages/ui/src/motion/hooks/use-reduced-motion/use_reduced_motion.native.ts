import { useContext, useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

import { MotionConfigContext } from "../../context/motion_config_context.js";
import { MotionTimingController } from "../../controllers/motion_timing_controller.js";

import type { ReducedMotionOptions } from "../../types/reduced_motion_options.js";

export function useReducedMotion(options: ReducedMotionOptions = {}): boolean {
  const config = useContext(MotionConfigContext);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;

    async function loadPreference(): Promise<void> {
      try {
        const enabled = await AccessibilityInfo.isReduceMotionEnabled();
        if (mounted) {
          setReducedMotion(enabled);
        }
      } catch {
        // Ignore unavailable native accessibility queries
      }
    }

    void loadPreference();

    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => {
      if (mounted) {
        setReducedMotion(enabled);
      }
    });

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return (
    reducedMotion ||
    (options.systemOnly !== true && MotionTimingController.isReducedByConfig(config))
  );
}
