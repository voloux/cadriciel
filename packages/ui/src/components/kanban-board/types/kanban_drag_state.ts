import type { KanbanCard } from "./kanban_card.js";
import type { KanbanPointerEvent } from "./kanban_pointer_event.js";

export interface KanbanDragState {
  readonly card: KanbanCard;
  readonly fromColumnId: string;
  readonly fromIndex: number;
  readonly startX: number;
  readonly startY: number;
  readonly pointerId: number | undefined;
  readonly target: KanbanPointerEvent["currentTarget"];
  readonly isTouchPending: boolean;
  touchReady: boolean;
  active: boolean;
}
