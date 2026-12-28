import type { ReactionItem } from "./reaction_item.js";

export interface ReactionPickerState {
  readonly selectedIds: readonly string[];
  readonly expanded: boolean;
  readonly searchQuery: string;
  readonly activeGridIndex: number;
  readonly focusedId: string | null;
  readonly filteredGridReactions: readonly ReactionItem[];
  readonly disabled: boolean;
}
