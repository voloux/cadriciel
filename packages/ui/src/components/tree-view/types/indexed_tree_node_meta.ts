import type { TreeViewNode } from "./tree_view_node.js";

export interface IndexedTreeNodeMeta {
  readonly node: TreeViewNode;
  readonly parentId: string | null;
  readonly siblingIds: readonly string[];
  readonly siblingIndex: number;
  readonly setSize: number;
  readonly posInSet: number;
}
