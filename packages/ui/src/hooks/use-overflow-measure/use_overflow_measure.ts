import { useCallback, useState } from "react";

import { countFittingItems } from "../../shared/index.js";

import type { BoundingRect } from "@voloux/ui/core";

import type { OverflowMeasureOptions, OverflowMeasureResult } from "../../shared/index.js";

/**
 * Counts how many items of a row fit their container, from the widths they really have. The others
 * belong in a menu behind one more button.
 *
 * Only the first item may shrink, and only while the row is tight. All items count as visible until
 * each one has been measured, which includes the server.
 */
export function useOverflowMeasure(options: OverflowMeasureOptions): OverflowMeasureResult {
  const {
    itemKeys,
    fixedKeys = [],
    fixedWidth = 0,
    gap,
    overflowButtonWidth,
    minimumItemWidth,
  } = options;
  const [containerWidth, setContainerWidth] = useState(0);
  const [widths, setWidths] = useState<Readonly<Record<string, number>>>({});

  const itemWidths = itemKeys.map((key) => widths[key] ?? 0);
  const fixedWidths = fixedKeys.map((key) => widths[key] ?? 0);
  const isMeasured =
    containerWidth > 0 && [...itemWidths, ...fixedWidths].every((width) => width > 0);
  const row = {
    itemWidths,
    room: containerWidth - fixedWidths.reduce((sum, width) => sum + width, fixedWidth),
    gap,
    overflowButtonWidth,
  };
  const visibleCount = isMeasured
    ? countFittingItems({ ...row, minimumItemWidth })
    : itemKeys.length;
  const isTight =
    isMeasured && countFittingItems({ ...row, minimumItemWidth: Number.POSITIVE_INFINITY }) === 0;

  const measureContainer = useCallback((rect: BoundingRect): void => {
    setContainerWidth(rect.width);
  }, []);

  // An item that has shrunk does not tell how much room it needs.
  const shrunkenKey = isTight ? itemKeys[0] : undefined;
  const measureItem = useCallback(
    (key: string, rect: BoundingRect): void => {
      if (key !== shrunkenKey) {
        setWidths((prev) => (prev[key] === rect.width ? prev : { ...prev, [key]: rect.width }));
      }
    },
    [shrunkenKey],
  );

  return { visibleCount, isTight, measureContainer, measureItem };
}
