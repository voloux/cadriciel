import { useSyncExternalStore } from "react";

import { ThemeController } from "../../controllers/theme_controller.js";

export function usePrefersContrast(): boolean {
  return useSyncExternalStore(
    ThemeController.subscribePrefersContrast,
    ThemeController.getPrefersContrastSnapshot,
    ThemeController.getPrefersContrastServerSnapshot,
  );
}
