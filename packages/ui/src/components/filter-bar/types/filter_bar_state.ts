import type { FilterOperator } from "./filter_operator.js";

export interface FilterBarState {
  readonly selectedFacetId: string;
  readonly selectedOperator: FilterOperator;
  readonly draftValue: string;
  readonly draftValueTo: string;
  readonly optionPickerOpen: boolean;
  readonly hoveredControlKey: string | null;
  readonly focusedControlKey: string | null;
  readonly searchFocused: boolean;
}
