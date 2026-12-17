import { useEffect } from "react";

import { BodyScrollLockController } from "../../shared/controllers/body_scroll_lock_controller.js";

export function useBodyScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked) {
      return undefined;
    }
    return BodyScrollLockController.acquire();
  }, [locked]);
}
