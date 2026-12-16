import type { CompiledTokenSet } from "@voloux/ui/tokens";

/**
 * Corner radius for an input surface following `config.defaults.input.shape`. Multi-line surfaces
 * cap the pill shape at the `xl` radius so tall boxes do not collapse into a capsule.
 */
export function resolveInputRadius(
  tokens: CompiledTokenSet,
  shape: "rounded" | "pill" | "sharp",
  multiline?: boolean,
): number {
  if (shape === "pill") {
    return multiline === true ? tokens.radii.xl : tokens.radii.full;
  }
  if (shape === "sharp") {
    return 0;
  }
  return tokens.radii.md;
}
