import type { TreeViewPointerEvent } from "./tree_view_pointer_event.js";

export interface TreeViewDragState {
  readonly nodeId: string;
  readonly startX: number;
  readonly startY: number;
  readonly pointerId: number | undefined;
  readonly target: TreeViewPointerEvent["currentTarget"];
  readonly isTouchPending: boolean;
  touchReady: boolean;
  active: boolean;
}
