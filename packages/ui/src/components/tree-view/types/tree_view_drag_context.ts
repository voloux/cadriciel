import type { HapticEvent } from "@voloux/ui/motion";

import type { TreeViewDropPosition } from "./tree_view_drop_position.js";

export interface TreeViewDragContext {
  readonly isDraggable: boolean;
  readonly activationDistancePx: number;
  readonly touchLongPressToDrag: boolean;
  readonly longPressDelayMs: number;
  readonly itemNodes: ReadonlyMap<string, unknown>;
  readonly onExpandedChange?: ((nextExpandedIds: readonly string[]) => void) | undefined;
  readonly onMoveNode?:
    | ((move: {
        readonly nodeId: string;
        readonly targetId: string;
        readonly position: TreeViewDropPosition;
      }) => void)
    | undefined;
  readonly onTactile?: ((event: HapticEvent) => void) | undefined;
}
