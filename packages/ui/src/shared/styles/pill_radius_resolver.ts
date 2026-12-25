import type { CompiledTokenSet } from "@voloux/ui/tokens";

/**
 * Corner radius for the badges and chips that components draw themselves, so they follow
 * `defaults.badge.shape` and `defaults.chip.shape` like `Badge` and `Chip` do.
 */
export class PillRadiusResolver {
  static resolve(tokens: CompiledTokenSet, shape: "pill" | "rounded" | "sharp"): number {
    if (shape === "pill") {
      return tokens.radii.full;
    }
    return shape === "rounded" ? tokens.radii.sm : 0;
  }

  static resolveBadge(tokens: CompiledTokenSet): number {
    return PillRadiusResolver.resolve(tokens, tokens.config.defaults.badge.shape);
  }

  static resolveChip(tokens: CompiledTokenSet): number {
    return PillRadiusResolver.resolve(tokens, tokens.config.defaults.chip.shape);
  }
}
