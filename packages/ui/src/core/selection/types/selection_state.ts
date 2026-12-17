import type { SelectionMode } from "./selection_mode.js";

export interface SelectionState {
  readonly selectedIds: readonly string[];
  readonly items: readonly string[];
  readonly mode: SelectionMode;
  readonly anchorKey: string | null;
}
