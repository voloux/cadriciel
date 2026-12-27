import { useCallback, useSyncExternalStore } from "react";

import { KeyboardHeightController } from "../../controllers/keyboard_height_controller.js";

export function useKeyboardHeight(): number {
  const subscribe = useCallback((onStoreChange: () => void): (() => void) => {
    if (typeof window === "undefined") {
      return (): void => {};
    }
    const rawViewport: unknown = Reflect.get(globalThis, "visualViewport");
    if (rawViewport === null || rawViewport === undefined) {
      return (): void => {};
    }
    const viewport = window.visualViewport;
    if (viewport === null) {
      return (): void => {};
    }
    viewport.addEventListener("resize", onStoreChange);
    viewport.addEventListener("scroll", onStoreChange);
    return (): void => {
      viewport.removeEventListener("resize", onStoreChange);
      viewport.removeEventListener("scroll", onStoreChange);
    };
  }, []);

  const getClientSnapshot = useCallback((): number => {
    if (typeof window === "undefined") {
      return 0;
    }
    const rawViewport: unknown = Reflect.get(globalThis, "visualViewport");
    if (rawViewport === null || rawViewport === undefined) {
      return 0;
    }
    const viewport = window.visualViewport;
    if (viewport === null) {
      return 0;
    }
    return KeyboardHeightController.computeVisualViewportHeight(
      window.innerHeight,
      viewport.height,
      viewport.offsetTop,
      viewport.scale,
    );
  }, []);

  const getServerSnapshot = useCallback((): number => 0, []);

  return useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
}
