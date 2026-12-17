import { useSyncExternalStore } from "react";

import { ThemeController } from "../../controllers/theme_controller.js";

export function useSystemScheme(): "light" | "dark" {
  return useSyncExternalStore(
    ThemeController.subscribeSystemScheme,
    ThemeController.getSystemSchemeSnapshot,
    ThemeController.getSystemSchemeServerSnapshot,
  );
}
