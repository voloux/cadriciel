import type { SelectOption } from "./select_option.js";

export interface SelectOptionGroup<TValue extends string = string> {
  readonly label: string;
  readonly options: ReadonlyArray<SelectOption<TValue>>;
}
