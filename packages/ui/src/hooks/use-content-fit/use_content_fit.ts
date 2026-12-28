import { useLayoutEffect, useState } from "react";

import { BrowserNodeGuard } from "@voloux/ui/core";

import type { RefObject } from "react";

/**
 * Tells whether all entries of a row fit into it, so that it does not have to scroll. A row that
 * scrolls cuts off everything around its entries as well, such as their shadows.
 *
 * The row needs `position: "relative"` and `minWidth: 0`. Always `false` without a DOM.
 */
export function useContentFit(ref: RefObject<unknown>): boolean {
  const [isFitting, setIsFitting] = useState(false);

  // Before the browser paints, so that a row that fits never shows cut off.
  useLayoutEffect(() => {
    const row = ref.current;
    if (
      !BrowserNodeGuard.isHtmlElement(row) ||
      typeof globalThis.ResizeObserver !== "function" ||
      typeof globalThis.MutationObserver !== "function"
    ) {
      return undefined;
    }

    const measure = (): void => {
      const room = row.clientWidth;
      // Offsets are rounded. They leave out transforms, so a marker that glides over the entries
      // does not count.
      const isInside = [...row.children].every(
        (entry) =>
          !BrowserNodeGuard.isHtmlElement(entry) ||
          (entry.offsetLeft >= -1 && entry.offsetLeft + entry.offsetWidth <= room + 1),
      );
      setIsFitting(room > 0 && isInside);
    };
    const sizes = new globalThis.ResizeObserver(measure);
    const watchEntries = (): void => {
      sizes.disconnect();
      sizes.observe(row);
      for (const entry of row.children) {
        sizes.observe(entry);
      }
      measure();
    };
    const entries = new globalThis.MutationObserver(watchEntries);
    entries.observe(row, { childList: true });
    watchEntries();

    return (): void => {
      entries.disconnect();
      sizes.disconnect();
    };
  }, [ref]);

  return isFitting;
}
