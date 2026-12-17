import type { TreeVisibleNode } from "@voloux/ui/core";

import type { TreeViewDropTarget } from "./tree_view_drop_target.js";

export interface TreeViewState {
  readonly expandedIds: readonly string[];
  readonly visibleNodes: readonly TreeVisibleNode[];
  readonly selectedIds: readonly string[];
  readonly activeId: string | null;
  readonly hoveredId: string | null;
  readonly focusedId: string | null;
  readonly draggingNodeId: string | null;
  readonly dropTarget: TreeViewDropTarget | null;
  readonly announcement: string;
}
