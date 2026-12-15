import type { SelectOption } from "./select-option.js";

export interface FlattenedSelectOption {
  readonly option: SelectOption;
  readonly groupLabel?: string | undefined;
  readonly isFirstInGroup: boolean;
}
