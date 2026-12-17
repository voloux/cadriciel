import type { SemanticTone } from "@voloux/ui/tokens";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { BootstrapIconName } from "./bootstrap_icon_name.js";
import type { IconSize } from "./icon_size.js";

export interface IconProps {
  readonly name: BootstrapIconName;
  readonly size?: IconSize | undefined;
  readonly color?: string | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly rotate?: 0 | 90 | 180 | 270 | (number & {}) | undefined;
  readonly flip?: "horizontal" | "vertical" | "both" | undefined;
  readonly mirrorInRtl?: boolean | undefined;
  readonly spin?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly testId?: string | undefined;
}
