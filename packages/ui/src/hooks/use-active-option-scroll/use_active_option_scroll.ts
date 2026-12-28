import { useLayoutEffect, useRef } from "react";

import { InputModalityController } from "@voloux/ui/core";

import { DomInteractionController } from "../../shared/controllers/dom_interaction_controller.js";

import type { ActiveOptionScrollOptions } from "../../shared/types/active_option_scroll_options.js";

/**
 * Keeps the option marked with `aria-activedescendant` in view: when the list opens, and whenever
 * the keyboard marks another one. A list never scrolls because the mouse moves over it.
 */
export function useActiveOptionScroll(options: ActiveOptionScrollOptions): void {
  const { activeOptionId, containerRef, scrollToOption } = options;
  const markedIdRef = useRef<string | undefined>(undefined);

  useLayoutEffect(() => {
    const isOpening = markedIdRef.current === undefined;
    markedIdRef.current = activeOptionId;
    if (
      activeOptionId === undefined ||
      (!isOpening && !InputModalityController.isKeyboardActive())
    ) {
      return;
    }
    const option = DomInteractionController.findElementById(activeOptionId, containerRef.current);
    if (option === null) {
      scrollToOption?.();
    } else {
      DomInteractionController.scrollIntoView(option);
    }
  }, [activeOptionId, containerRef, scrollToOption]);
}
