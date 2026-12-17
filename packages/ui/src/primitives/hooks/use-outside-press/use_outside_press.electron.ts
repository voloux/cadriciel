import { useEffect } from "react";

import { useOutsidePress as useWebOutsidePress } from "./use_outside_press.web.js";

import type { RefObject } from "react";

export function useOutsidePress(
  ref: RefObject<unknown> | ReadonlyArray<RefObject<unknown>>,
  onOutsidePress: () => void,
  enabled = true,
  options?: {
    readonly mode?: "pass-through" | "consume" | undefined;
    readonly isModal?: boolean | undefined;
  },
): void {
  useWebOutsidePress(ref, onOutsidePress, enabled, options);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") {
      return undefined;
    }

    const handleWindowBlur = (): void => {
      onOutsidePress();
    };

    window.addEventListener("blur", handleWindowBlur);
    return (): void => {
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, [onOutsidePress, enabled]);
}
