import { useSyncExternalStore } from "react";

import { ThemeController } from "../../controllers/theme_controller.js";

export function useResolvedDirection(configDirection: "ltr" | "rtl" | "auto"): "ltr" | "rtl" {
  const ambientDir = useSyncExternalStore(
    ThemeController.subscribeAmbientDirection,
    ThemeController.getAmbientDirectionSnapshot,
    ThemeController.getAmbientDirectionServerSnapshot,
  );

  if (configDirection === "ltr" || configDirection === "rtl") {
    return configDirection;
  }
  return ambientDir;
}
