import type { KanbanDropTarget } from "./kanban_drop_target.js";

export interface KanbanBoardState {
  readonly announcement: string;
  readonly draggingCardId: string | null;
  readonly dropTarget: KanbanDropTarget | null;
  readonly draggingColumnId: string | null;
  readonly columnDropIndex: number | null;
  readonly hoveredCardId: string | null;
  readonly focusedCardId: string | null;
  readonly hoveredBtnKey: string | null;
  readonly focusedBtnKey: string | null;
  readonly focusRingCardId: string | null;
}
