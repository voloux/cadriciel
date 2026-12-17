import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { StructuralIconName } from "./structural_icon_name.js";

export interface StructuralIconProps {
  readonly name: StructuralIconName;
  readonly size?: number | undefined;
  readonly color?: string | undefined;
  readonly strokeWidth?: number | undefined;
  readonly lineCap?: "round" | "square" | undefined;
  readonly ariaLabel?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
