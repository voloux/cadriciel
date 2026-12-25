import { useEffect, useRef, useState } from "react";

import { BrowserNodeGuard } from "@voloux/ui/core";

import type { RefObject } from "react";

/**
 * Reports when an element's wide layout does not fit the container it was placed in, which a
 * viewport breakpoint cannot see (a drawer, a sidebar, one column of a form).
 *
 * The element needs `maxWidth: "100%"`. The width its wide layout asks for is remembered, and the
 * wide layout returns once the container has room for it. Always `false` without a DOM.
 */
export function useNarrowContainer(ref: RefObject<unknown>): boolean {
  const [isNarrow, setIsNarrow] = useState(false);
  const wideWidthRef = useRef(0);

  useEffect(() => {
    // Extra room required before widening again, so rounding and padding cannot cause a loop.
    const widenTolerancePx = 24;
    const element = ref.current;
    const ResizeObserverCtor =
      "ResizeObserver" in globalThis && typeof globalThis.ResizeObserver === "function"
        ? globalThis.ResizeObserver
        : undefined;
    if (ResizeObserverCtor === undefined || !BrowserNodeGuard.isElement(element)) {
      return undefined;
    }
    const container = element.parentElement;
    if (container === null) {
      return undefined;
    }

    // Observing reports the current size right away, so there is no separate first measurement.
    const observer = new ResizeObserverCtor((entries) => {
      const available = entries[0]?.contentRect.width ?? 0;
      if (available <= 0) {
        return;
      }
      if (isNarrow) {
        setIsNarrow(available < wideWidthRef.current + widenTolerancePx);
        return;
      }
      if (element.scrollWidth - element.clientWidth > 1) {
        wideWidthRef.current = element.scrollWidth;
        setIsNarrow(true);
      }
    });
    observer.observe(container);
    return (): void => {
      observer.disconnect();
    };
  }, [ref, isNarrow]);

  return isNarrow;
}
