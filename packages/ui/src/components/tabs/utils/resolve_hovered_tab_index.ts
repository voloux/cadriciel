import { NodeBoundsReader } from "@voloux/ui/core";

export function resolveHoveredTabIndex(
  tabNodes: readonly unknown[],
  coord: number,
  isVertical: boolean,
  fallbackIndex: number,
): number {
  for (const [index, node] of tabNodes.entries()) {
    const bounds = NodeBoundsReader.read(node);
    if (bounds !== null) {
      const start = isVertical ? bounds.top : bounds.left;
      const end = isVertical ? bounds.bottom : bounds.right;
      if (coord >= start && coord <= end) {
        return index;
      }
    }
  }
  return fallbackIndex;
}
