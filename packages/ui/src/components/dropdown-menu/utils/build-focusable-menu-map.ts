import type { DropdownMenuItem } from "../types/dropdown-menu-item.js";
import type { FocusableMenuMap } from "../types/focusable-menu-map.js";

export function buildFocusableMenuMap(items: readonly DropdownMenuItem[]): FocusableMenuMap {
  const itemIndexToFocusable = new Map<number, number>();
  const focusableToItemIndex: number[] = [];
  const disabledFocusableIndices: number[] = [];
  const labels: string[] = [];

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    if (item === undefined) {
      continue;
    }
    const itemType = item.type ?? "action";
    if (itemType === "header" || itemType === "separator") {
      continue;
    }
    const focusableIndex = focusableToItemIndex.length;
    itemIndexToFocusable.set(index, focusableIndex);
    focusableToItemIndex.push(index);
    labels.push(item.label ?? item.id);
    if (item.disabled === true) {
      disabledFocusableIndices.push(focusableIndex);
    }
  }

  return { itemIndexToFocusable, focusableToItemIndex, disabledFocusableIndices, labels };
}
