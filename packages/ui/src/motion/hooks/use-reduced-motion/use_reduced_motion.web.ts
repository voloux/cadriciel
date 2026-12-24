import { useContext, useSyncExternalStore } from "react";

import { MotionConfigContext } from "../../context/motion_config_context.js";
import { MotionTimingController } from "../../controllers/motion_timing_controller.js";

import type { ReducedMotionOptions } from "../../types/reduced_motion_options.js";

export function useReducedMotion(options: ReducedMotionOptions = {}): boolean {
  const config = useContext(MotionConfigContext);
  const isReducedBySystem = useSyncExternalStore(
    MotionTimingController.subscribeReducedMotion,
    MotionTimingController.getReducedMotionSnapshot,
    MotionTimingController.getReducedMotionServerSnapshot,
  );
  return (
    isReducedBySystem ||
    (options.systemOnly !== true && MotionTimingController.isReducedByConfig(config))
  );
}
