import type { TreeViewNode } from "./tree_view_node.js";

export interface TreeViewPendingFocus {
  readonly id: string;
  readonly sourceNodes: readonly TreeViewNode[];
  readonly requestedAt: number;
}
