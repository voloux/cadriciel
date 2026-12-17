import { TokenCompilerController } from "@voloux/ui/tokens";

import { FontWeightStyleResolver } from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

export class BreadcrumbsStyleResolver {
  static resolveNavStyle(style?: PrimitiveStyle): PrimitiveStyle {
    const base: PrimitiveStyle = { display: "flex", alignItems: "center", boxSizing: "border-box" };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }

  static resolveFontWeights(config: ResolvedVolouxConfig): {
    readonly medium: NonNullable<PrimitiveStyle["fontWeight"]>;
    readonly semibold: NonNullable<PrimitiveStyle["fontWeight"]>;
  } {
    return {
      medium: FontWeightStyleResolver.resolve(config.typography.weights.medium),
      semibold: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
    };
  }

  static resolveHiddenItemRadius(tokens: CompiledTokenSet, config: ResolvedVolouxConfig): number {
    return TokenCompilerController.computeConcentricRadius(
      tokens.radii.lg,
      tokens.spacing["1"] ?? 4,
      config.geometry.concentricRadius,
    );
  }
}
