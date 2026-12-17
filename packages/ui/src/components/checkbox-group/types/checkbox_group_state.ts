import type { SelectionCheckState } from "@voloux/ui/core";

export interface CheckboxGroupState {
  readonly values: readonly string[];
  readonly selectAllState: SelectionCheckState;
  readonly disabled: boolean;
}
