import type { FittingItemsInput } from "../types/fitting_items_input.js";

/** How many items fit in a row, with a button for the others unless all of them do. */
export function countFittingItems(input: FittingItemsInput): number {
  const { itemWidths, gap, overflowButtonWidth, minimumItemWidth = 0 } = input;
  // Widths are rounded, so together they can come out slightly wider than their container.
  const room = input.room + 0.5;
  const lastIndex = itemWidths.length - 1;
  const buttonWidth = gap + overflowButtonWidth;
  // A single item gives in before it goes behind the button.
  const firstWidth = Math.min(itemWidths[0] ?? 0, minimumItemWidth);
  const keepsFirst = firstWidth === 0 || firstWidth + (lastIndex > 0 ? buttonWidth : 0) <= room;
  let used = -gap;
  let fitting = keepsFirst ? Math.min(1, itemWidths.length) : 0;
  for (const [index, width] of itemWidths.entries()) {
    used += gap + width;
    if (used + (index === lastIndex ? 0 : buttonWidth) <= room) {
      fitting = index + 1;
    }
  }
  return fitting;
}
