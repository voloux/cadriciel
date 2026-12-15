import type { CompiledTokenSet } from "@voloux/ui/tokens";

export function resolveSurfaceRadius(
  radius: keyof CompiledTokenSet["radii"] | number | undefined,
  tokens: CompiledTokenSet,
  concentricRadius: number | null,
): number | undefined {
  if (typeof radius === "number") {
    return radius;
  }
  if (radius !== undefined) {
    return tokens.radii[radius];
  }
  if (concentricRadius !== null) {
    return concentricRadius;
  }
  return undefined;
}
