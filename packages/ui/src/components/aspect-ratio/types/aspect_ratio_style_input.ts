import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { AspectRatioProps } from "./aspect_ratio_props.js";

export interface AspectRatioStyleInput {
  readonly safeRatio: number;
  readonly overflow?: AspectRatioProps["overflow"];
  readonly resolvedRadius: number;
  readonly reducedMotion: boolean;
  readonly style?: PrimitiveStyle | undefined;
}
