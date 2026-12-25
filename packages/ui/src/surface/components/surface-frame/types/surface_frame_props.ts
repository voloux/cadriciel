import type { CSSProperties, ReactNode, Ref } from "react";

import type { SemanticTone } from "@voloux/ui/tokens";

import type { SurfaceEmphasis } from "../../../types/surface_emphasis.js";
import type { SurfaceInteractionState } from "../../../types/surface_interaction_state.js";
import type { SurfaceTier } from "../../../types/surface_tier.js";

export interface SurfaceFrameProps {
  readonly tier?: SurfaceTier | undefined;
  readonly emphasis?: SurfaceEmphasis | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly state?: SurfaceInteractionState | undefined;
  readonly focused?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  readonly selected?: boolean | undefined;
  /** Pass `false` for one part of a larger surface that casts the shadow for all of its parts. */
  readonly elevated?: boolean | undefined;
  /**
   * Keeps a neutral or brand soft fill visible on a surface of the same color. Set it on small
   * parts, such as buttons, chips and badges, that have to stand out from the card they are placed
   * on.
   */
  readonly distinct?: boolean | undefined;
  /**
   * Set it on bars that content scrolls behind. The tints of dark themes let that content show
   * through otherwise. Glass keeps blurring what is behind it.
   */
  readonly opaque?: boolean | undefined;
  readonly radius?: number | undefined;
  readonly padding?: number | undefined;
  readonly pointerAngle?: number | undefined;
  readonly suppressTransform?: boolean | undefined;
  readonly tilt?: boolean | undefined;
  readonly sheen?: boolean | undefined;
  /**
   * Color painted instead of the tier's own fill. When the page's text colors are not readable on
   * it, the content gets a theme resolved against this color.
   */
  readonly fill?: string | undefined;
  /**
   * Surfaces publish their color (`--vx-backdrop`) and matching neutral fills (`--vx-fill-*`) for
   * their content, and solid and inverted ones redeclare every `--vx-*` color. Pass `false` for a
   * leaf surface whose content never reads them.
   */
  readonly emitContentVars?: boolean | undefined;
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
  readonly style?: CSSProperties | Record<string, unknown> | undefined;
  readonly role?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly ariaLabelledBy?: string | undefined;
  readonly ariaDescribedBy?: string | undefined;
  readonly ariaErrorMessage?: string | undefined;
  readonly ariaInvalid?: boolean | undefined;
  /**
   * Browsers add an area that scrolls to the tab order when nothing in it is. Pass `-1` for a list
   * whose keys are handled elsewhere, such as the options of a combobox.
   */
  readonly tabIndex?: number | undefined;
  readonly id?: string | undefined;
  readonly testID?: string | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly children?: ReactNode | undefined;
}
