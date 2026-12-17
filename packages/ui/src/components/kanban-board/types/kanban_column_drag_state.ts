import type { KanbanPointerEvent } from "./kanban_pointer_event.js";

export interface KanbanColumnDragState {
  readonly columnId: string;
  readonly columnTitle: string;
  readonly fromIndex: number;
  readonly startX: number;
  readonly startY: number;
  readonly pointerId: number | undefined;
  readonly target: KanbanPointerEvent["currentTarget"];
  readonly isTouchPending: boolean;
  touchReady: boolean;
  active: boolean;
}
