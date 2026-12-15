import type { ReactNode } from "react";

import type { PrimitiveStyle } from "./primitive-style.js";

export interface FocusScopePrimitiveProps {
  readonly trapped?: boolean | undefined;
  readonly autoFocus?: boolean | undefined;
  readonly restoreFocus?: boolean | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly testId?: string | undefined;
  readonly onEscapeKeyDown?: (() => void) | undefined;
  readonly children?: ReactNode | undefined;
}
