import { useCallback, useState } from "react";

import { countFittingItems } from "../../shared/index.js";

import type { BoundingRect } from "@voloux/ui/core";

import type { OverflowMeasureOptions, OverflowMeasureResult } from "../../shared/index.js";

/**
 * Counts how many items of a row fit their container, from the widths they really have. The others
 * belong in a menu behind one more button.
 *
 * Items may only shrink while a single one is visible. All of them count as visible until each one
 * has been measured, which includes the server.
 */
export function useOverflowMeasure(options: OverflowMeasureOptions): OverflowMeasureResult {
  const { itemKeys, fixedKeys = [], fixedWidth = 0, gap, overflowButtonWidth } = options;
  const [containerWidth, setContainerWidth] = useState(0);
  const [widths, setWidths] = useState<Readonly<Record<string, number>>>({});

  const itemWidths = itemKeys.map((key) => widths[key] ?? 0);
  const fixedWidths = fixedKeys.map((key) => widths[key] ?? 0);
  const isMeasured =
    containerWidth > 0 && [...itemWidths, ...fixedWidths].every((width) => width > 0);
  const visibleCount = isMeasured
    ? countFittingItems({
        itemWidths,
        room: containerWidth - fixedWidths.reduce((sum, width) => sum + width, fixedWidth),
        gap,
        overflowButtonWidth,
      })
    : itemKeys.length;

  const measureContainer = useCallback((rect: BoundingRect): void => {
    setContainerWidth(rect.width);
  }, []);

  // A single visible item may have shrunk, so its width does not tell how much room it needs.
  const shrunkenKey = isMeasured && visibleCount === 1 ? itemKeys[0] : undefined;
  const measureItem = useCallback(
    (key: string, rect: BoundingRect): void => {
      if (key !== shrunkenKey) {
        setWidths((prev) => (prev[key] === rect.width ? prev : { ...prev, [key]: rect.width }));
      }
    },
    [shrunkenKey],
  );

  return { visibleCount, measureContainer, measureItem };
}
