import { NodeBoundsReader } from "@voloux/ui/core";

import type { NodeBounds } from "@voloux/ui/core";

export function readKanbanNodeRect(node: unknown): NodeBounds | null {
  return NodeBoundsReader.read(node);
}
