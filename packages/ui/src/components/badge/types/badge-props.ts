import type { ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";
import type { SurfaceEmphasis } from "@voloux/surface";
import type { SemanticTone } from "@voloux/tokens";

export interface BadgeProps {
  readonly label?: string | undefined;
  readonly count?: number | undefined;
  readonly max?: number | undefined;
  readonly showZero?: boolean | undefined;
  readonly dot?: boolean | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly emphasis?: SurfaceEmphasis | undefined;
  readonly children?: ReactNode | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
