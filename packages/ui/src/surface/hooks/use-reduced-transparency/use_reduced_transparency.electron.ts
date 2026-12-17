import { useCallback, useContext, useMemo, useSyncExternalStore } from "react";

import { ElectronAdapterContext, ElectronBridgeController } from "@voloux/ui/core";

import { ThemeController } from "../../controllers/theme_controller.js";

export function useReducedTransparency(): boolean {
  const adapter = useContext(ElectronAdapterContext);
  const bridge = useMemo(() => new ElectronBridgeController(adapter), [adapter]);

  const subscribe = useCallback(
    (callback: () => void): (() => void) => {
      const unsubscribeNative = bridge.subscribeNativeTheme(callback);
      const unsubscribeMedia = ThemeController.subscribeReducedTransparency(callback);
      return (): void => {
        unsubscribeNative();
        unsubscribeMedia();
      };
    },
    [bridge],
  );

  const getSnapshot = useCallback((): boolean => {
    const nativeValue = bridge.getNativeReducedTransparency();
    if (nativeValue !== null) {
      return nativeValue;
    }
    return ThemeController.getReducedTransparencySnapshot();
  }, [bridge]);

  return useSyncExternalStore(
    subscribe,
    getSnapshot,
    ThemeController.getReducedTransparencyServerSnapshot,
  );
}
