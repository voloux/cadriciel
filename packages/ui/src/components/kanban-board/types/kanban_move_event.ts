export interface KanbanMoveEvent {
  readonly cardId: string;
  readonly fromColumnId: string;
  readonly toColumnId: string;
  readonly toIndex: number;
}
