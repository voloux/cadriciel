import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { SpinnerVariant } from "./spinner_variant.js";

export interface SpinnerProps {
  readonly variant?: SpinnerVariant | undefined;
  readonly size?: "sm" | "md" | "lg" | number | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
