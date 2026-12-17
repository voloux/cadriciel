import type { SelectionBehavior } from "./selection_behavior.js";
import type { SelectionMode } from "./selection_mode.js";

export interface SelectionOptions {
  readonly items: readonly string[];
  readonly mode?: SelectionMode | undefined;
  readonly behavior?: SelectionBehavior | undefined;
  readonly disabledKeys?: readonly string[] | undefined;
  readonly initialSelected?: readonly string[] | undefined;
  readonly minSelected?: number | undefined;
  readonly maxSelected?: number | undefined;
  readonly childrenByParent?: Readonly<Record<string, readonly string[]>> | undefined;
}
