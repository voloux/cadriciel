import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceEmphasis, SurfaceInteractionState, SurfaceTier } from "@voloux/ui/surface";
import type { CompiledTokenSet, SemanticTone } from "@voloux/ui/tokens";

export interface SurfaceProps {
  readonly tier?: SurfaceTier | undefined;
  readonly emphasis?: SurfaceEmphasis | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly state?: SurfaceInteractionState | undefined;
  readonly interactive?: boolean | undefined;
  readonly radius?: keyof CompiledTokenSet["radii"] | number | undefined;
  readonly padding?: number | string | undefined;
  readonly containerQuery?: boolean | undefined;
  readonly pointerAngle?: number | undefined;
  readonly tilt?: boolean | undefined;
  readonly sheen?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly loading?: boolean | undefined;
  readonly selected?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  readonly onPress?: (() => void) | undefined;
  readonly onHoverChange?: ((hovered: boolean) => void) | undefined;
  readonly onFocusChange?: ((focused: boolean) => void) | undefined;
  readonly accessibilityLabel?: string | undefined;
  readonly accessibilityRole?:
    | "button"
    | "link"
    | "tab"
    | "menuitem"
    | "checkbox"
    | "radio"
    | "switch"
    | "none"
    | undefined;
  readonly as?:
    | "div"
    | "section"
    | "article"
    | "header"
    | "footer"
    | "nav"
    | "main"
    | "aside"
    | "span"
    | undefined;
  readonly className?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly role?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly children?: ReactNode | undefined;
}
