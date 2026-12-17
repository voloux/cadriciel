import { BaseStyleResolver } from "@voloux/ui/core";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { AspectRatioStyleInput } from "../types/aspect_ratio_style_input.js";

export class AspectRatioStyleResolver extends BaseStyleResolver<
  AspectRatioStyleInput,
  PrimitiveStyle
> {
  static resolve(input: AspectRatioStyleInput): PrimitiveStyle {
    const transitionValue = input.reducedMotion
      ? undefined
      : "border-radius var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)";
    const base: PrimitiveStyle = {
      position: "relative",
      width: "100%",
      aspectRatio: input.safeRatio,
      overflow: input.overflow ?? "hidden",
      borderRadius: input.resolvedRadius,
      transition: transitionValue,
    };
    if (input.style !== undefined) {
      return { ...base, ...input.style };
    }
    return base;
  }

  resolve(input: AspectRatioStyleInput): PrimitiveStyle {
    return AspectRatioStyleResolver.resolve(input);
  }
}
