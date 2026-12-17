import type { PresentationState } from "@voloux/ui/core";

import type { SkeletonVariant } from "./skeleton_variant.js";

export interface SkeletonState extends PresentationState {
  readonly variant: SkeletonVariant;
  readonly lineCount: number;
  readonly loaded: boolean;
  readonly isHidden: boolean;
}
