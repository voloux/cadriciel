import type { KanbanCard } from "./kanban-card.js";

export interface KanbanColumn {
  readonly id: string;
  readonly title: string;
  readonly wipLimit?: number | undefined;
  readonly cards: readonly KanbanCard[];
}
