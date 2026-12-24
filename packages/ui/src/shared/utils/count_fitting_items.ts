import type { FittingItemsInput } from "../types/fitting_items_input.js";

/** How many items fit in a row, with a button for the others unless all of them do. */
export function countFittingItems(input: FittingItemsInput): number {
  const { itemWidths, gap, overflowButtonWidth } = input;
  // Widths are rounded, so together they can come out slightly wider than their container.
  const room = input.room + 0.5;
  const lastIndex = itemWidths.length - 1;
  let used = -gap;
  let fitting = Math.min(1, itemWidths.length);
  for (const [index, width] of itemWidths.entries()) {
    used += gap + width;
    const needed = index === lastIndex ? used : used + gap + overflowButtonWidth;
    if (needed <= room) {
      fitting = index + 1;
    }
  }
  return fitting;
}
