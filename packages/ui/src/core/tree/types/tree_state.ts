import type { TreeVisibleNode } from "./tree_visible_node.js";

export interface TreeState {
  readonly activeId: string | null;
  readonly expandedIds: readonly string[];
  readonly visibleNodes: readonly TreeVisibleNode[];
}
