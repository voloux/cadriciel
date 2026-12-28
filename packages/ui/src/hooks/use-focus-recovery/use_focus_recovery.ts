import { useLayoutEffect, useRef } from "react";

import { FocusRecoveryController } from "../../shared/controllers/focus_recovery_controller.js";

import type { RefObject } from "react";

/**
 * Keeps keyboard focus inside `containerRef` when the focused control disappears, for example after
 * a tag, a file, or a notification was removed. Focus moves to the control that took its place, or
 * back to where it came from once nothing is left.
 *
 * Call it in the component that renders the changing list. Does nothing on React Native.
 */
export function useFocusRecovery(containerRef: RefObject<unknown>): void {
  const controllerRef = useRef<FocusRecoveryController | null>(null);

  useLayoutEffect(
    () => (): void => {
      controllerRef.current?.dispose();
    },
    [],
  );

  useLayoutEffect(() => {
    controllerRef.current ??= new FocusRecoveryController();
    controllerRef.current.sync(containerRef.current);
  });
}
