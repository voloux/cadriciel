import { NodeBoundsReader } from "@voloux/ui/core";

/** The index of the element in a row that lies at `clientX`, else of the one closest to it. */
export function findClosestNodeIndex(nodes: readonly unknown[], clientX: number): number {
  let closestIndex = -1;
  let closestDistance = Number.POSITIVE_INFINITY;
  for (const [index, node] of nodes.entries()) {
    const bounds = NodeBoundsReader.read(node);
    if (bounds !== null && bounds.width > 0) {
      const distance = Math.max(bounds.left - clientX, clientX - bounds.right, 0);
      if (distance < closestDistance) {
        closestIndex = index;
        closestDistance = distance;
      }
    }
  }
  return closestIndex;
}
