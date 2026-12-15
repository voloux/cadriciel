import { useEffect } from "react";

import type { RefObject } from "react";

export function useOutsidePress(
  ref: RefObject<unknown> | ReadonlyArray<RefObject<unknown>>,
  onOutsidePress: () => void,
  enabled = true,
): void {
  useEffect(() => {
    if (!enabled || typeof document === "undefined") {
      return undefined;
    }

    const handlePointerDown = (event: Event): void => {
      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }

      const refs: ReadonlyArray<RefObject<unknown>> = Array.isArray(ref) ? ref : [ref];
      let hasMountedNode = false;
      for (const item of refs) {
        const container = item.current;
        if (container instanceof Node) {
          hasMountedNode = true;
          if (container.contains(target)) {
            return;
          }
        }
      }

      if (hasMountedNode) {
        onOutsidePress();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
    };
  }, [ref, onOutsidePress, enabled]);
}
