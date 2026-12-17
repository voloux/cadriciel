import type { ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface FormFieldErrorProps {
  readonly children?: ReactNode | undefined;
  readonly forceShow?: boolean | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
