import { getUniqueKeys } from "../../../shared/index.js";
import { getBreadcrumbItemKey } from "./get_breadcrumb_item_key.js";

import type { BreadcrumbItem } from "../types/breadcrumb_item.js";

/** A key of its own for every item, also in a trail like "src / app / src" without ids. */
export function getBreadcrumbItemKeys(items: readonly BreadcrumbItem[]): readonly string[] {
  return getUniqueKeys(items.map((item) => getBreadcrumbItemKey(item)));
}
