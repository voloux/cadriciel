import type { KanbanCard } from "./kanban_card.js";

export interface KanbanColumn {
  readonly id: string;
  readonly title: string;
  readonly wipLimit?: number | undefined;
  readonly cards: readonly KanbanCard[];
}
