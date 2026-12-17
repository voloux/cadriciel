import type { ReactNode, RefObject } from "react";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";

export interface FocusScopePrimitiveProps {
  readonly trapped?: boolean | undefined;
  readonly autoFocus?: boolean | undefined;
  readonly restoreFocus?: boolean | undefined;
  readonly initialFocusRef?: RefObject<unknown> | undefined;
  readonly finalFocusRef?: RefObject<unknown> | undefined;
  /**
   * When `trapped` is true, marks background document siblings `inert` (with `aria-hidden="true"`
   * fallback) while the modal scope is active. Defaults to `true`.
   */
  readonly isolateBackground?: boolean | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly testId?: string | undefined;
  readonly onEscapeKeyDown?: (() => void) | undefined;
  readonly children?: ReactNode | undefined;
}
