import type { StructuralIconName } from "./structural_icon_name.js";

export interface StructuralIconState {
  readonly name: StructuralIconName;
  readonly size: number;
  readonly strokeWidth: number;
}
