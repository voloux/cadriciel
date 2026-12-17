import type { KanbanColumn } from "./kanban_column.js";

export interface KanbanBoardModelOptions {
  readonly columns: readonly KanbanColumn[];
}
