import { CornerRadiusResolver } from "@voloux/ui/tokens";

import type { CompiledTokenSet } from "@voloux/ui/tokens";

/** A number is exact. A step of the theme leaves the content of a surface with `padding` alone. */
export function resolveSurfaceRadius(
  radius: keyof CompiledTokenSet["radii"] | number | undefined,
  tokens: CompiledTokenSet,
  concentricRadius: number | null,
  padding = 0,
): number | undefined {
  if (typeof radius === "number") {
    return radius;
  }
  if (radius !== undefined) {
    return padding > 0 && radius !== "full"
      ? CornerRadiusResolver.fit(tokens.radii[radius], padding)
      : tokens.radii[radius];
  }
  if (concentricRadius !== null) {
    return concentricRadius;
  }
  return undefined;
}
