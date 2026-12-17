import type { ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { SkeletonVariant } from "./skeleton_variant.js";

export interface SkeletonProps {
  readonly variant?: SkeletonVariant | undefined;
  readonly lines?: number | undefined;
  readonly width?: number | string | undefined;
  readonly height?: number | string | undefined;
  readonly loaded?: boolean | undefined;
  readonly ariaHidden?: boolean | undefined;
  readonly children?: ReactNode | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
