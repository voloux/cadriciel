import type { BoundingRect } from "@voloux/ui/core";

import type { FlattenedSelectOption } from "./flattened_select_option.js";
import type { SelectOption } from "./select_option.js";

export interface SelectState {
  readonly selectedValue: string | undefined;
  readonly selectedOption: SelectOption | undefined;
  readonly allFlatOptions: readonly FlattenedSelectOption[];
  readonly visibleOptions: readonly FlattenedSelectOption[];
  readonly open: boolean;
  readonly anchorRect: BoundingRect;
  readonly searchQuery: string;
  readonly activeIndex: number;
  readonly triggerHovered: boolean;
  readonly triggerFocused: boolean;
  readonly disabled: boolean;
  readonly invalid: boolean;
  readonly searchable: boolean;
}
