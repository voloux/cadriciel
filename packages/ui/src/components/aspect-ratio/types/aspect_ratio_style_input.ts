import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { AspectRatioProps } from "./aspect_ratio_props.js";

export interface AspectRatioStyleInput {
  readonly safeRatio: number;
  /** Whether the content stands in a box of its own, which is exactly as tall as the frame. */
  readonly hasContentBox?: boolean | undefined;
  readonly overflow?: AspectRatioProps["overflow"];
  readonly resolvedRadius: number;
  readonly reducedMotion: boolean;
  readonly style?: PrimitiveStyle | undefined;
}
