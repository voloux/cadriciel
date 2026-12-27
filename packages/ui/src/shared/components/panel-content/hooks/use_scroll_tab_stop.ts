import { useLayoutEffect, useState } from "react";

import { BrowserNodeGuard } from "@voloux/ui/core";
import { FocusScopePrimitiveController } from "@voloux/ui/primitives";

import type { RefObject } from "react";

/**
 * Whether a box has to take the focus, because it scrolls and nothing in it does: the arrow keys
 * scroll what has the focus. Chrome and Firefox add such a box to the tab order by themselves,
 * unless it is the first or the last stop of a dialog. Always `false` without a DOM.
 */
export function useScrollTabStop(ref: RefObject<unknown>): boolean {
  const [isTabStop, setIsTabStop] = useState(false);

  useLayoutEffect(() => {
    const box = ref.current;
    if (
      !BrowserNodeGuard.isHtmlElement(box) ||
      typeof globalThis.ResizeObserver !== "function" ||
      typeof globalThis.MutationObserver !== "function"
    ) {
      return undefined;
    }

    const measure = (): void => {
      setIsTabStop(
        box.scrollHeight > box.clientHeight + 1 &&
          !FocusScopePrimitiveController.getFocusableElements(box).some((node) =>
            FocusScopePrimitiveController.isTabbable(node),
          ),
      );
    };
    const sizes = new globalThis.ResizeObserver(measure);
    const watchParts = (): void => {
      sizes.disconnect();
      sizes.observe(box);
      for (const part of box.children) {
        sizes.observe(part);
      }
      measure();
    };
    const parts = new globalThis.MutationObserver(watchParts);
    parts.observe(box, {
      attributeFilter: ["disabled", "hidden", "inert", "tabindex"],
      characterData: true,
      childList: true,
      subtree: true,
    });
    watchParts();

    return (): void => {
      parts.disconnect();
      sizes.disconnect();
    };
  }, [ref]);

  return isTabStop;
}
