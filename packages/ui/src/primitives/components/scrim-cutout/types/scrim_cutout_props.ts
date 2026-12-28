import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";

export interface ScrimCutoutProps {
  readonly ref?: Ref<unknown> | undefined;
  /** The color of everything around the opening. */
  readonly color: string;
  /** Place, size, corners, and border of the opening, in pixels from the edges of its container. */
  readonly style: PrimitiveStyle;
  readonly testId?: string | undefined;
  readonly children?: ReactNode | undefined;
}
