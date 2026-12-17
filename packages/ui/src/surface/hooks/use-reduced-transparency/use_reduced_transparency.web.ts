import { useSyncExternalStore } from "react";

import { ThemeController } from "../../controllers/theme_controller.js";

export function useReducedTransparency(): boolean {
  return useSyncExternalStore(
    ThemeController.subscribeReducedTransparency,
    ThemeController.getReducedTransparencySnapshot,
    ThemeController.getReducedTransparencyServerSnapshot,
  );
}
