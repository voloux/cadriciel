import type { SortableItem } from "./sortable_item.js";

export interface SortablePendingFocus {
  readonly itemId: string;
  readonly part: "item" | "prev" | "next";
  readonly sourceItems: readonly SortableItem[];
  readonly requestedAt: number;
}
