import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "./primitive-style.js";

interface PrimitiveKeyEvent {
  readonly key: string;
  readonly code: string;
  readonly shiftKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

interface BoxPointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly button: number;
  readonly shiftKey?: boolean | undefined;
  readonly pointerId?: number | undefined;
  readonly currentTarget?:
    | {
        readonly getBoundingClientRect?: () => {
          readonly left: number;
          readonly top: number;
          readonly width: number;
          readonly height: number;
        };
        readonly setPointerCapture?: (pointerId: number) => void;
        readonly releasePointerCapture?: (pointerId: number) => void;
      }
    | undefined;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

interface BoxWheelEvent {
  readonly deltaX: number;
  readonly deltaY: number;
  readonly ctrlKey: boolean;
  readonly shiftKey: boolean;
  readonly metaKey: boolean;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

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
  readonly ariaHidden?: boolean | undefined;
  readonly ariaLive?: "off" | "polite" | "assertive" | undefined;
  readonly ariaModal?: boolean | undefined;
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
  readonly ariaSort?: "none" | "ascending" | "descending" | "other" | undefined;
  readonly ariaOrientation?: "horizontal" | "vertical" | undefined;
  readonly tabIndex?: number | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly dir?: "ltr" | "rtl" | "auto" | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly onKeyDown?: ((event: PrimitiveKeyEvent) => void) | undefined;
  readonly onClick?: ((event: BoxPointerEvent) => void) | undefined;
  readonly onDoubleClick?: (() => void) | undefined;
  readonly onPointerEnter?: ((event: BoxPointerEvent) => void) | undefined;
  readonly onPointerLeave?: ((event: BoxPointerEvent) => void) | undefined;
  readonly onPointerDown?: ((event: BoxPointerEvent) => void) | undefined;
  readonly onPointerUp?: ((event: BoxPointerEvent) => void) | undefined;
  readonly onPointerMove?: ((event: BoxPointerEvent) => void) | undefined;
  readonly onPointerCancel?: ((event: BoxPointerEvent) => void) | undefined;
  readonly onLostPointerCapture?: ((event: BoxPointerEvent) => void) | undefined;
  readonly onFocus?: (() => void) | undefined;
  readonly onBlur?: (() => void) | undefined;
  readonly onContextMenu?: ((event: BoxPointerEvent) => void) | undefined;
  readonly onWheel?: ((event: BoxWheelEvent) => void) | undefined;
  readonly children?: ReactNode | undefined;
}
