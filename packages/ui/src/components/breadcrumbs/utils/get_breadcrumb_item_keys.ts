import { getBreadcrumbItemKey } from "./get_breadcrumb_item_key.js";

import type { BreadcrumbItem } from "../types/breadcrumb_item.js";

/** A key of its own for every item, also in a trail like "src / app / src" without ids. */
export function getBreadcrumbItemKeys(items: readonly BreadcrumbItem[]): readonly string[] {
  const taken = new Set<string>();
  return items.map((item) => {
    const itemKey = getBreadcrumbItemKey(item);
    let key = itemKey;
    for (let count = 2; taken.has(key); count += 1) {
      key = `${itemKey}-${String(count)}`;
    }
    taken.add(key);
    return key;
  });
}
