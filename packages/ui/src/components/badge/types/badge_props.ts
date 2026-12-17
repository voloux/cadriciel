import type { ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceEmphasis } from "@voloux/ui/surface";
import type { SemanticTone } from "@voloux/ui/tokens";

export interface BadgeProps {
  readonly label?: string | undefined;
  readonly count?: number | undefined;
  readonly max?: number | undefined;
  readonly showZero?: boolean | undefined;
  readonly dot?: boolean | undefined;
  readonly pulse?: boolean | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly emphasis?: SurfaceEmphasis | undefined;
  readonly shape?: "pill" | "rounded" | "sharp" | undefined;
  readonly children?: ReactNode | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
