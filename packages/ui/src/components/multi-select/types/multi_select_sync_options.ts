import type { MultiSelectOption } from "./multi_select_option.js";

export interface MultiSelectSyncOptions {
  readonly options: readonly MultiSelectOption[];
  /** Options that are not listed at the moment, but name chosen values. */
  readonly unlistedOptions?: readonly MultiSelectOption[] | undefined;
  /** The text that the app itself has searched `options` for. For this text, all of them match. */
  readonly searchedQuery?: string | undefined;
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
