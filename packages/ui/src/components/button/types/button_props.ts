import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceEmphasis } from "@voloux/ui/surface";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { ButtonSize } from "./button_size.js";

export interface ButtonProps {
  readonly emphasis?: SurfaceEmphasis | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly size?: ButtonSize | undefined;
  readonly shape?: "rounded" | "pill" | "sharp" | undefined;
  readonly leadingIcon?: ReactNode | undefined;
  readonly trailingIcon?: ReactNode | undefined;
  readonly fullWidth?: boolean | undefined;
  readonly loading?: boolean | undefined;
  readonly success?: boolean | undefined;
  readonly sheen?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly accessibleDisabled?: boolean | undefined;
  readonly focusableWhenDisabled?: boolean | undefined;
  readonly onPress?: (() => void) | undefined;
  readonly type?: "button" | "submit" | "reset" | undefined;
  readonly ariaLabel?: string | undefined;
  readonly ariaPressed?: boolean | "mixed" | undefined;
  readonly ariaExpanded?: boolean | undefined;
  readonly ariaControls?: string | undefined;
  readonly ariaHasPopup?: boolean | "menu" | "listbox" | "tree" | "grid" | "dialog" | undefined;
  readonly ariaDescribedBy?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly children?: ReactNode | undefined;
}
