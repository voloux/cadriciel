import { FontWeightStyleResolver } from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

export class TableOfContentsStyleResolver {
  static readonly defaultRowHeight = 32;

  static resolveRootStyle(options: {
    readonly tokens: CompiledTokenSet;
    readonly fontFamily: string;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: options.tokens.spacing["2"] ?? 8,
      fontFamily: options.fontFamily,
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
  }

  static resolveFontWeights(config: ResolvedVolouxConfig): {
    readonly regular: NonNullable<PrimitiveStyle["fontWeight"]>;
    readonly medium: NonNullable<PrimitiveStyle["fontWeight"]>;
    readonly semibold: NonNullable<PrimitiveStyle["fontWeight"]>;
  } {
    return {
      regular: FontWeightStyleResolver.resolve(config.typography.weights.regular),
      medium: FontWeightStyleResolver.resolve(config.typography.weights.medium),
      semibold: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
    };
  }

  static resolveItemColor(
    isActive: boolean,
    isHovered: boolean,
    schemeTokens: SchemeTokenSet,
  ): string {
    if (isActive) {
      return schemeTokens.ramps.brand.step11;
    }
    if (isHovered) {
      return schemeTokens.foreground;
    }
    return schemeTokens.foregroundMuted;
  }
}
