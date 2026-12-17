import type { PresentationState } from "@voloux/ui/core";

import type { SpinnerVariant } from "./spinner_variant.js";

export interface SpinnerState extends PresentationState {
  readonly variant: SpinnerVariant;
  readonly dimension: number;
  readonly dotSize: number;
}
