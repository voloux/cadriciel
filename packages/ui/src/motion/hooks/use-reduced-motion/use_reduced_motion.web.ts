import { useSyncExternalStore } from "react";

import { MotionTimingController } from "../../controllers/motion_timing_controller.js";

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    MotionTimingController.subscribeReducedMotion,
    MotionTimingController.getReducedMotionSnapshot,
    MotionTimingController.getReducedMotionServerSnapshot,
  );
}
