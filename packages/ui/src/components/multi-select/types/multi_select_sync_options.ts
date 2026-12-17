import type { MultiSelectOption } from "./multi_select_option.js";

export interface MultiSelectSyncOptions {
  readonly options: readonly MultiSelectOption[];
  readonly controlled: boolean;
  readonly value?: readonly string[] | undefined;
  readonly searchable: boolean;
  readonly maxVisibleChips: number;
  readonly min?: number | undefined;
  readonly max?: number | undefined;
  readonly disabled: boolean;
  readonly invalid: boolean;
  readonly onChange?: ((values: readonly string[]) => void) | undefined;
}
