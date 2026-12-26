import type { ComboboxOption } from "./combobox_option.js";

export interface ComboboxState {
  readonly value: string | undefined;
  readonly selectedLabel: string;
  readonly isSelectionResolved: boolean;
  readonly query: string;
  readonly trimmedQuery: string;
  readonly filteredOptions: readonly ComboboxOption[];
  readonly showCreateRow: boolean;
  readonly totalActionableCount: number;
  readonly activeIndex: number;
  readonly clampedActiveIndex: number;
  readonly open: boolean;
  readonly focused: boolean;
  readonly disabled: boolean;
  readonly invalid: boolean;
  readonly loading: boolean;
  /** Whether the options could not be loaded. */
  readonly failed: boolean;
  readonly creatable: boolean;
}
