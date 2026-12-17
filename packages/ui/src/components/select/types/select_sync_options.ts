import type { SelectOption } from "./select_option.js";
import type { SelectOptionGroup } from "./select_option_group.js";

export interface SelectSyncOptions {
  readonly options: ReadonlyArray<SelectOption | SelectOptionGroup>;
  readonly controlled: boolean;
  readonly value?: string | undefined;
  readonly disabled: boolean;
  readonly invalid: boolean;
  readonly searchable: boolean;
  readonly onChange?: ((value: string) => void) | undefined;
}
