import type { ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface FormFieldLabelProps {
  readonly children?: ReactNode | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
