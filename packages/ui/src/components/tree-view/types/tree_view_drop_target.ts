import type { TreeViewDropPosition } from "./tree_view_drop_position.js";

export interface TreeViewDropTarget {
  readonly targetId: string;
  readonly position: TreeViewDropPosition;
}
