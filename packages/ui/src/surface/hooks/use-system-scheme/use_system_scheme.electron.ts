import { useCallback, useContext, useMemo, useSyncExternalStore } from "react";

import { ElectronAdapterContext, ElectronBridgeController } from "@voloux/ui/core";

import { ThemeController } from "../../controllers/theme_controller.js";

export function useSystemScheme(): "light" | "dark" {
  const adapter = useContext(ElectronAdapterContext);
  const bridge = useMemo(() => new ElectronBridgeController(adapter), [adapter]);

  const subscribe = useCallback(
    (callback: () => void): (() => void) => {
      const unsubscribeNative = bridge.subscribeNativeTheme(callback);
      const unsubscribeMedia = ThemeController.subscribeSystemScheme(callback);
      return (): void => {
        unsubscribeNative();
        unsubscribeMedia();
      };
    },
    [bridge],
  );

  const getSnapshot = useCallback((): "light" | "dark" => {
    const nativeDark = bridge.getNativeDarkMode();
    if (nativeDark !== null) {
      return nativeDark ? "dark" : "light";
    }
    return ThemeController.getSystemSchemeSnapshot();
  }, [bridge]);

  return useSyncExternalStore(
    subscribe,
    getSnapshot,
    ThemeController.getSystemSchemeServerSnapshot,
  );
}
