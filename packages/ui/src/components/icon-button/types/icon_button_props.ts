import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceEmphasis } from "@voloux/ui/surface";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { ButtonSize } from "../../button/index.js";
import type { IconButtonShape } from "./icon_button_shape.js";

export interface IconButtonProps {
  readonly ariaLabel: string;
  readonly icon: ReactNode;
  readonly activeIcon?: ReactNode | undefined;
  readonly active?: boolean | undefined;
  readonly size?: ButtonSize | undefined;
  readonly emphasis?: SurfaceEmphasis | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly shape?: IconButtonShape | undefined;
  readonly tooltip?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly accessibleDisabled?: boolean | undefined;
  readonly focusableWhenDisabled?: boolean | undefined;
  readonly loading?: boolean | undefined;
  readonly onPress?: (() => void) | undefined;
  readonly type?: "button" | "submit" | "reset" | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
