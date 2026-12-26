import type { ComboboxOption } from "./combobox_option.js";

export interface ComboboxSyncOptions {
  readonly options: readonly ComboboxOption[];
  /** Options that are not listed now, but tell the label of the value. */
  readonly unlistedOptions?: readonly ComboboxOption[] | undefined;
  /** The text that `options` were found for. They are listed as they are while it stays. */
  readonly searchedQuery?: string | undefined;
  readonly controlled: boolean;
  readonly value?: string | undefined;
  readonly disabled: boolean;
  readonly invalid: boolean;
  readonly loading: boolean;
  /** Whether the options could not be loaded. */
  readonly failed?: boolean | undefined;
  readonly creatable: boolean;
  readonly onChange?: ((value: string) => void) | undefined;
  readonly onCreateOption?: ((query: string) => void) | undefined;
}
