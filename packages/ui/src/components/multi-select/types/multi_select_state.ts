import type { BoundingRect } from "@voloux/ui/core";

import type { MultiSelectOption } from "./multi_select_option.js";

export interface MultiSelectState {
  readonly values: readonly string[];
  readonly visibleChips: readonly MultiSelectOption[];
  readonly overflowCount: number;
  readonly filteredOptions: readonly MultiSelectOption[];
  readonly open: boolean;
  readonly anchorRect: BoundingRect;
  readonly searchQuery: string;
  readonly activeIndex: number;
  readonly triggerFocused: boolean;
  readonly disabled: boolean;
  readonly invalid: boolean;
  readonly searchable: boolean;
}
