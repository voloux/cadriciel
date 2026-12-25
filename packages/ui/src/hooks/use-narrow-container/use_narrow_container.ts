import { useLayoutEffect, useRef, useState } from "react";

import { BrowserNodeGuard } from "@voloux/ui/core";

import type { RefObject } from "react";

/**
 * Reports when an element's wide layout does not fit the container it was placed in, which a
 * viewport breakpoint cannot see (a drawer, a sidebar, one column of a form).
 *
 * The element needs `maxWidth: "100%"`. The wide layout returns once the container has grown by
 * what was missing. Always `false` without a DOM.
 */
export function useNarrowContainer(ref: RefObject<unknown>): boolean {
  const [isNarrow, setIsNarrow] = useState(false);
  const neededWidthRef = useRef(0);

  // Before the browser paints, so that the wide layout never shows where it does not fit.
  useLayoutEffect(() => {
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

    const measure = (available: number): void => {
      if (available <= 0) {
        return;
      }
      if (isNarrow) {
        setIsNarrow(available < neededWidthRef.current);
        return;
      }
      const missing = element.scrollWidth - element.clientWidth;
      if (missing > 1) {
        // The element may get only a part of the container, such as one column of a grid, so what
        // counts is the room that is missing and not the width of the wide layout.
        neededWidthRef.current = available + missing + widenTolerancePx;
        setIsNarrow(true);
      }
    };

    if (!isNarrow) {
      const { paddingLeft, paddingRight } = globalThis.getComputedStyle(container);
      const padding = [paddingLeft, paddingRight]
        .map((side) => Number.parseFloat(side))
        .filter((side) => side > 0)
        .reduce((sum, side) => sum + side, 0);
      measure(container.clientWidth - padding);
    }
    // Observing reports the current size right away.
    const observer = new ResizeObserverCtor((entries) => {
      measure(entries[0]?.contentRect.width ?? 0);
    });
    observer.observe(container);
    return (): void => {
      observer.disconnect();
    };
  }, [ref, isNarrow]);

  return isNarrow;
}
