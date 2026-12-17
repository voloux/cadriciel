import type { HapticEvent } from "@voloux/ui/motion";

import type { TreeViewDropPosition } from "./tree_view_drop_position.js";

export interface TreeViewKeyboardContext {
  readonly draggable: boolean;
  readonly isRtl: boolean;
  readonly itemNodes: ReadonlyMap<string, unknown>;
  readonly locale?: string | undefined;
  readonly onSelect?: ((nextSelectedIds: readonly string[], nodeId: string) => void) | undefined;
  readonly onExpandedChange?: ((nextExpandedIds: readonly string[]) => void) | undefined;
  readonly onRequestLazyLoad?: ((nodeId: string) => void) | undefined;
  readonly onMoveNode?:
    | ((move: {
        readonly nodeId: string;
        readonly targetId: string;
        readonly position: TreeViewDropPosition;
      }) => void)
    | undefined;
  readonly onTactile?: ((event: HapticEvent) => void) | undefined;
}
