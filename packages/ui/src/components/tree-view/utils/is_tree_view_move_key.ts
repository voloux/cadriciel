import type { TreeViewMoveKey } from "../types/tree_view_move_key.js";

export function isTreeViewMoveKey(key: string): key is TreeViewMoveKey {
  return (
    key === "ArrowDown" ||
    key === "ArrowUp" ||
    key === "ArrowRight" ||
    key === "ArrowLeft" ||
    key === "Home" ||
    key === "End"
  );
}
