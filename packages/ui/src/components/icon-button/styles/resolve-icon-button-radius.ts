import type { CompiledTokenSet } from "@voloux/tokens";

import type { IconButtonShape } from "../types/icon-button-shape.js";

export function resolveIconButtonRadius(
  tokens: CompiledTokenSet,
  dimension: number,
  shape: IconButtonShape,
): number {
  if (shape === "circle") {
    return tokens.radii.full;
  }
  if (shape === "squircle") {
    return Math.round(dimension * 0.34);
  }
  return tokens.radii.md;
}
