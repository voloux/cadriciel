import type { ReactNode, Ref } from "react";

import type { SwipeDirection } from "@voloux/ui/core";

import type { FocusRingPlacement } from "../../../types/focus_ring_placement.js";
import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { SlotRenderProp } from "../../slot-primitive/types/slot_render_prop.js";
import type { BoxPointerEvent } from "./box_pointer_event.js";
import type { BoxWheelEvent } from "./box_wheel_event.js";
import type { PrimitiveKeyEvent } from "./primitive_key_event.js";

export interface BoxProps {
  readonly as?:
    | "div"
    | "span"
    | "section"
    | "article"
    | "header"
    | "footer"
    | "main"
    | "nav"
    | "aside"
    | "ul"
    | "ol"
    | "li"
    | "dl"
    | "dt"
    | "dd"
    | "figure"
    | "figcaption"
    | "blockquote"
    | "pre"
    | "fieldset"
    | "legend"
    | "form"
    | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly role?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly ariaLabelledBy?: string | undefined;
  readonly ariaDescribedBy?: string | undefined;
  readonly ariaErrorMessage?: string | undefined;
  readonly ariaInvalid?: boolean | undefined;
  readonly ariaRequired?: boolean | undefined;
  readonly ariaHidden?: boolean | undefined;
  readonly ariaLive?: "off" | "polite" | "assertive" | undefined;
  readonly ariaModal?: boolean | undefined;
  readonly ariaMultiSelectable?: boolean | undefined;
  readonly ariaExpanded?: boolean | undefined;
  readonly ariaPressed?: boolean | undefined;
  readonly ariaSelected?: boolean | undefined;
  readonly ariaChecked?: boolean | "mixed" | undefined;
  readonly ariaDisabled?: boolean | undefined;
  readonly ariaBusy?: boolean | undefined;
  readonly ariaCurrent?: boolean | "page" | "step" | "location" | "date" | "time" | undefined;
  readonly ariaValueMin?: number | undefined;
  readonly ariaValueMax?: number | undefined;
  readonly ariaValueNow?: number | undefined;
  readonly ariaValueText?: string | undefined;
  readonly ariaLevel?: number | undefined;
  readonly ariaPosInSet?: number | undefined;
  readonly ariaSetSize?: number | undefined;
  readonly ariaRowCount?: number | undefined;
  readonly ariaRowIndex?: number | undefined;
  readonly ariaColCount?: number | undefined;
  readonly ariaColIndex?: number | undefined;
  readonly ariaSort?: "none" | "ascending" | "descending" | "other" | undefined;
  readonly ariaOrientation?: "horizontal" | "vertical" | undefined;
  readonly tabIndex?: number | undefined;
  /**
   * Placement of the brand's focus ring, drawn on boxes with a `tabIndex` that do not set
   * `style.outline` themselves. Default: `"outside"`.
   */
  readonly focusRing?: FocusRingPlacement | undefined;
  readonly id?: string | undefined;
  readonly className?: string | undefined;
  readonly dataAttributes?: Readonly<Record<string, string | undefined>> | undefined;
  readonly translate?: "yes" | "no" | undefined;
  readonly inert?: boolean | undefined;
  readonly render?: SlotRenderProp | undefined;
  readonly testId?: string | undefined;
  readonly dir?: "ltr" | "rtl" | "auto" | undefined;
  readonly desktopDragRegion?: "drag" | "no-drag" | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly onKeyDown?: ((event: PrimitiveKeyEvent) => void) | undefined;
  readonly onClick?: ((event: BoxPointerEvent) => void) | undefined;
  readonly onDoubleClick?: ((event: BoxPointerEvent) => void) | undefined;
  readonly onPointerEnter?: ((event: BoxPointerEvent) => void) | undefined;
  readonly onPointerLeave?: ((event: BoxPointerEvent) => void) | undefined;
  readonly onPointerDown?: ((event: BoxPointerEvent) => void) | undefined;
  /** Web only: lets toolbars cancel the focus change a mouse press would cause. */
  readonly onMouseDown?:
    | ((event: {
        readonly target?: unknown;
        readonly currentTarget?: unknown;
        readonly preventDefault: () => void;
      }) => void)
    | undefined;
  readonly onPointerUp?: ((event: BoxPointerEvent) => void) | undefined;
  readonly onPointerMove?: ((event: BoxPointerEvent) => void) | undefined;
  readonly onPointerCancel?: ((event: BoxPointerEvent) => void) | undefined;
  /** Called when the box loses a pointer that it has captured itself. */
  readonly onLostPointerCapture?: ((event: BoxPointerEvent) => void) | undefined;
  /**
   * The directions in which the pointer handlers of the box follow a finger. The browser does not
   * scroll then, unless something under the finger can still be scrolled that way. Web only.
   */
  readonly swipeDirections?: readonly SwipeDirection[] | undefined;
  /**
   * Keeps a finger on the box from scrolling anything while `true`, such as while an item is
   * dragged after a long press. Pass `false` before that, so that the box is prepared: phones then
   * neither select the text under the finger nor open the menu of a link. Web only.
   */
  readonly holdsTouch?: boolean | undefined;
  readonly onFocus?:
    | ((event: { readonly target?: unknown; readonly currentTarget?: unknown }) => void)
    | undefined;
  /** `relatedTarget` is the element that gets the focus instead, if there is one. */
  readonly onBlur?:
    | ((event: {
        readonly target?: unknown;
        readonly currentTarget?: unknown;
        readonly relatedTarget?: unknown;
      }) => void)
    | undefined;
  readonly onContextMenu?: ((event: BoxPointerEvent) => void) | undefined;
  readonly onWheel?: ((event: BoxWheelEvent) => void) | undefined;
  readonly children?: ReactNode | undefined;
}
