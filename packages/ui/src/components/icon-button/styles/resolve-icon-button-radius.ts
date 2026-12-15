import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { IconButtonShape } from "../types/icon-button-shape.js";

export function resolveIconButtonRadius(
  tokens: CompiledTokenSet,
  dimension: number,
  shape: IconButtonShape,
  borderRadiusCap?: number,
): number {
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
