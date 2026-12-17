import type { KanbanColumn } from "./kanban_column.js";

export interface KanbanPendingFocus {
  readonly kind: "card" | "column";
  readonly id: string;
  readonly part: "card" | "prev" | "next";
  readonly sourceColumns: readonly KanbanColumn[];
  readonly requestedAt: number;
}
