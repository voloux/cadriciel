import type { BoundingRect } from "@voloux/ui/core";

import type { ReactionItem } from "./reaction_item.js";

export interface ReactionPickerState {
  readonly selectedIds: readonly string[];
  readonly expanded: boolean;
  readonly anchorRect: BoundingRect;
  readonly searchQuery: string;
  readonly activeGridIndex: number;
  readonly focusedId: string | null;
  readonly filteredGridReactions: readonly ReactionItem[];
  readonly disabled: boolean;
}
