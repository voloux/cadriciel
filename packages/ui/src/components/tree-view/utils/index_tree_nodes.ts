import type { IndexedTreeNodeMeta } from "../types/indexed_tree_node_meta.js";
import type { TreeViewNode } from "../types/tree_view_node.js";

export function indexTreeNodes(
  nodes: readonly TreeViewNode[],
  map: Map<string, IndexedTreeNodeMeta>,
  parentId: string | null = null,
): void {
  const setSize = nodes.length;
  const siblingIds = nodes.map((entry) => entry.id);
  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index];
    if (node === undefined) {
      continue;
    }
    map.set(node.id, {
      node,
      parentId,
      siblingIds,
      siblingIndex: index,
      setSize,
      posInSet: index + 1,
    });
    if (node.children !== undefined && node.children.length > 0) {
      indexTreeNodes(node.children, map, node.id);
    }
  }
}
