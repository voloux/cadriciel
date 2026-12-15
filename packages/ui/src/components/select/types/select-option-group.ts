import type { SelectOption } from "./select-option.js";

export interface SelectOptionGroup {
  readonly label: string;
  readonly options: readonly SelectOption[];
}
