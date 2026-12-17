import type { TreeViewNode } from "../types/tree_view_node.js";

export function mergeLoadedTreeNodes(
  nodes: readonly TreeViewNode[],
  loadedById: ReadonlyMap<string, readonly TreeViewNode[]>,
): readonly TreeViewNode[] {
  if (loadedById.size === 0) {
    return nodes;
  }
  return nodes.map((node) => {
    const loaded = loadedById.get(node.id);
    const sourceChildren = loaded ?? node.children;
    if (sourceChildren === undefined) {
      return node;
    }
    const mergedChildren = mergeLoadedTreeNodes(sourceChildren, loadedById);
    if (mergedChildren === node.children) {
      return node;
    }
    return { ...node, children: mergedChildren };
  });
}
