import type { IndexedTreeNodeMeta } from "../types/indexed_tree_node_meta.js";

export function isDescendantTreeNode(
  ancestorId: string,
  candidateId: string,
  metaMap: ReadonlyMap<string, IndexedTreeNodeMeta>,
): boolean {
  let cursor = metaMap.get(candidateId)?.parentId ?? null;
  while (cursor !== null) {
    if (cursor === ancestorId) {
      return true;
    }
    cursor = metaMap.get(cursor)?.parentId ?? null;
  }
  return false;
}
