import { useCallback, useSyncExternalStore } from "react";

import { ViewportController } from "../../controllers/viewport_controller.js";

import type { ViewportSize } from "../../types/viewport_size.js";

export function useViewport(): ViewportSize {
  const subscribe = useCallback((onStoreChange: () => void): (() => void) => {
    if (typeof window === "undefined") {
      return (): void => {};
    }
    window.addEventListener("resize", onStoreChange);
    return (): void => {
      window.removeEventListener("resize", onStoreChange);
    };
  }, []);

  return useSyncExternalStore(
    subscribe,
    ViewportController.getDomClientSnapshot,
    ViewportController.getServerSnapshot,
  );
}
