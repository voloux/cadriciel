import type { ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

export interface ProgressRingProps {
  readonly value?: number | undefined;
  readonly size?: number | undefined;
  readonly strokeWidth?: number | undefined;
  readonly indeterminate?: boolean | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly label?: ReactNode | undefined;
  readonly showLabel?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly ariaValueText?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
