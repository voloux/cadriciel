import { NodeBoundsReader } from "@voloux/ui/core";

import type { NodeBounds } from "@voloux/ui/core";

export function readSortableItemRect(node: unknown): NodeBounds | null {
  return NodeBoundsReader.read(node);
}
