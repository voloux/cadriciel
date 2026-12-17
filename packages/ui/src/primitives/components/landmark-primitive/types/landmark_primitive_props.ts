import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";

export interface LandmarkPrimitiveProps {
  readonly as?: "main" | "nav" | "header" | "footer" | "aside" | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly id?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly ariaLabelledBy?: string | undefined;
  readonly className?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly children?: ReactNode | undefined;
}
