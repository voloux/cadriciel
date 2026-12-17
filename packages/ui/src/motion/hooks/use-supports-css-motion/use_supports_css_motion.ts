import { useSyncExternalStore } from "react";

import { MotionTimingController } from "../../controllers/motion_timing_controller.js";

export function useSupportsCssMotion(): boolean {
  return useSyncExternalStore(
    MotionTimingController.subscribeSupportsCssMotion,
    MotionTimingController.supportsCssMotion,
    MotionTimingController.getSupportsCssMotionServerSnapshot,
  );
}
