import type { CSSProperties, ReactNode, Ref } from "react";

import type { SemanticTone } from "@voloux/ui/tokens";

import type { SurfaceEmphasis } from "../../../types/surface_emphasis.js";
import type { SurfaceTier } from "../../../types/surface_tier.js";

export interface InteractiveSurfaceProps {
  readonly tier?: SurfaceTier | undefined;
  readonly emphasis?: SurfaceEmphasis | undefined;
  readonly tone?: SemanticTone | undefined;
  /** Color painted instead of the tier's own fill, with a theme for the content that suits it. */
  readonly fill?: string | undefined;
  readonly radius?: number | undefined;
  readonly padding?: number | undefined;
  readonly disabled?: boolean | undefined;
  readonly accessibleDisabled?: boolean | undefined;
  readonly loading?: boolean | undefined;
  readonly selected?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  /** Keeps a neutral or brand soft fill visible on a surface of the same color. */
  readonly distinct?: boolean | undefined;
  /**
   * Lays the control out like a block element: it fills its container, and hugs its content next to
   * others in a row. Native views always do.
   */
  readonly block?: boolean | undefined;
  readonly tilt?: boolean | undefined;
  readonly sheen?: boolean | undefined;
  readonly pointerAngle?: number | undefined;
  readonly expandHitTarget?: boolean | undefined;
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
  readonly className?: string | undefined;
  readonly style?: CSSProperties | Record<string, unknown> | undefined;
  readonly id?: string | undefined;
  readonly testID?: string | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly children?: ReactNode | undefined;
}
