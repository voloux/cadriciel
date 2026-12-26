import type { ReactNode, Ref } from "react";

import type { FocusRingPlacement } from "../../../types/focus_ring_placement.js";
import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { SlotRenderProp } from "../../slot-primitive/types/slot_render_prop.js";
import type { HitSlopInsets } from "./hit_slop_insets.js";
import type { PressableKeyEvent } from "./pressable_key_event.js";

export interface PressablePrimitiveProps {
  readonly ref?: Ref<unknown> | undefined;
  readonly href?: string | undefined;
  readonly target?: "_self" | "_blank" | "_parent" | "_top" | undefined;
  readonly rel?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly accessibleDisabled?: boolean | undefined;
  readonly ariaDisabled?: boolean | undefined;
  /** Marks the control as busy (for example a loading button) for assistive technology. */
  readonly ariaBusy?: boolean | undefined;
  readonly type?: "button" | "submit" | "reset" | undefined;
  readonly hitSlop?: number | HitSlopInsets | undefined;
  /**
   * Lets a small control respond to presses around it: at least 24px across for a mouse, and
   * `geometryScale.touchTargetMin` for touch. Nothing moves, so use it where neighbors leave room.
   * `"end"` keeps the side in front of the control as it is, for a button that follows a text, such
   * as the one that removes a chip.
   */
  readonly expandHitTarget?: boolean | "end" | undefined;
  readonly role?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly ariaLabelledBy?: string | undefined;
  readonly ariaPressed?: boolean | "mixed" | undefined;
  readonly ariaExpanded?: boolean | undefined;
  readonly ariaSelected?: boolean | undefined;
  readonly ariaChecked?: boolean | "mixed" | undefined;
  readonly ariaHasPopup?: boolean | "menu" | "listbox" | "tree" | "grid" | "dialog" | undefined;
  readonly ariaControls?: string | undefined;
  readonly ariaActiveDescendant?: string | undefined;
  readonly ariaDescribedBy?: string | undefined;
  readonly ariaErrorMessage?: string | undefined;
  readonly ariaInvalid?: boolean | undefined;
  readonly ariaRequired?: boolean | undefined;
  readonly ariaCurrent?: boolean | "page" | "step" | "location" | "date" | "time" | undefined;
  readonly tabIndex?: number | undefined;
  readonly id?: string | undefined;
  readonly className?: string | undefined;
  readonly dataAttributes?: Readonly<Record<string, string | undefined>> | undefined;
  readonly translate?: "yes" | "no" | undefined;
  /** Draws this element instead of a button or a link, with the content of the pressable. */
  readonly render?: SlotRenderProp | undefined;
  /**
   * Steps aside: the element has no box, no role, no tab stop, and hears no presses, as if only its
   * content were there. For content that may turn out to be a control. Pass `render` as well, so
   * that the content stays mounted when this changes.
   */
  readonly passive?: boolean | undefined;
  readonly testId?: string | undefined;
  readonly suppressDefaultFocusRing?: boolean | undefined;
  /** Placement of the default focus ring. Default: `"outside"`. */
  readonly focusRing?: FocusRingPlacement | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly onPress?: (() => void) | undefined;
  readonly onPressIn?: (() => void) | undefined;
  readonly onPressOut?: (() => void) | undefined;
  readonly onLongPress?: (() => void) | undefined;
  readonly onHoverIn?: (() => void) | undefined;
  readonly onHoverOut?: (() => void) | undefined;
  readonly onFocus?: (() => void) | undefined;
  readonly onBlur?: (() => void) | undefined;
  readonly onKeyDown?: ((event: PressableKeyEvent) => void) | undefined;
  readonly children?: ReactNode | undefined;
}
