import { NodeBoundsReader } from "@voloux/ui/core";

import type { DataTableElementBounds } from "../types/data_table_element_bounds.js";

export function readElementBounds(node: unknown): DataTableElementBounds | null {
  return NodeBoundsReader.read(node);
}
