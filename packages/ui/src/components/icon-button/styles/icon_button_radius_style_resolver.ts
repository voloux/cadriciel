import { BaseStyleResolver } from "@voloux/ui/core";

import type { IconButtonRadiusInput } from "../types/icon_button_radius_input.js";

export class IconButtonRadiusStyleResolver extends BaseStyleResolver<
  IconButtonRadiusInput,
  number
> {
  static resolve(input: IconButtonRadiusInput): number {
    const { tokens, dimension, shape, borderRadiusCap } = input;
    if (shape === "circle") {
      return tokens.radii.full;
    }
    if (shape === "squircle") {
      const squircleRadius = Math.round(dimension * 0.34);
      return borderRadiusCap !== undefined
        ? Math.min(borderRadiusCap, squircleRadius)
        : squircleRadius;
    }
    return tokens.radii.md;
  }

  resolve(input: IconButtonRadiusInput): number {
    return IconButtonRadiusStyleResolver.resolve(input);
  }
}
