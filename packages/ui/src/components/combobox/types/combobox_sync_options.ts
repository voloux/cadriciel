import type { ComboboxOption } from "./combobox_option.js";

export interface ComboboxSyncOptions {
  readonly options: readonly ComboboxOption[];
  readonly controlled: boolean;
  readonly value?: string | undefined;
  readonly disabled: boolean;
  readonly invalid: boolean;
  readonly loading: boolean;
  readonly creatable: boolean;
  readonly onChange?: ((value: string) => void) | undefined;
  readonly onCreateOption?: ((query: string) => void) | undefined;
}
