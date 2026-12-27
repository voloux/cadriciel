import type { OrderedCommandItem } from "../types/ordered_command_item.js";

/**
 * Brings the rows of each group together, so that it needs only one heading. The first row of a
 * group decides on its place, and the rows in it keep their order.
 */
export function groupCommandItems(
  entries: readonly OrderedCommandItem[],
): readonly OrderedCommandItem[] {
  const groups = new Map<string, OrderedCommandItem[]>();
  for (const entry of entries) {
    const { group = "" } = entry.item;
    const rows = groups.get(group);
    if (rows === undefined) {
      groups.set(group, [entry]);
    } else {
      rows.push(entry);
    }
  }
  return [...groups.values()].flat();
}
