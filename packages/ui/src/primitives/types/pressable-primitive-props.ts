import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "./primitive-style.js";

interface PressableKeyEvent {
  readonly key: string;
  readonly code: string;
  readonly shiftKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

interface HitSlopInsets {
  readonly top?: number | undefined;
  readonly right?: number | undefined;
  readonly bottom?: number | undefined;
  readonly left?: number | undefined;
}

export interface PressablePrimitiveProps {
  readonly ref?: Ref<unknown> | undefined;
  readonly href?: string | undefined;
  readonly target?: "_self" | "_blank" | "_parent" | "_top" | undefined;
  readonly rel?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly ariaDisabled?: boolean | undefined;
  /** Marks the control as busy (for example a loading button) for assistive technology. */
  readonly ariaBusy?: boolean | undefined;
  readonly type?: "button" | "submit" | "reset" | undefined;
  readonly hitSlop?: number | HitSlopInsets | undefined;
  readonly role?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly ariaPressed?: boolean | "mixed" | undefined;
  readonly ariaExpanded?: boolean | undefined;
  readonly ariaSelected?: boolean | undefined;
  readonly ariaChecked?: boolean | "mixed" | undefined;
  readonly ariaHasPopup?: boolean | "menu" | "listbox" | "tree" | "grid" | "dialog" | undefined;
  readonly ariaControls?: string | undefined;
  readonly ariaDescribedBy?: string | undefined;
  readonly ariaCurrent?: boolean | "page" | "step" | "location" | "date" | "time" | undefined;
  readonly tabIndex?: number | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly suppressDefaultFocusRing?: boolean | undefined;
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
