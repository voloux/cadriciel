import type { SkeletonVariant } from "./skeleton_variant.js";

export interface SkeletonOptions {
  readonly variant: SkeletonVariant;
  readonly lines?: number | undefined;
  readonly loaded: boolean;
  readonly ariaHidden: boolean;
}
