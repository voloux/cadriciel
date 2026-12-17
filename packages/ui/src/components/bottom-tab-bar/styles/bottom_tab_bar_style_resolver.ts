import { FontWeightStyleResolver } from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

export class BottomTabBarStyleResolver {
  static resolveNavStyle(options: {
    readonly isFloating: boolean;
    readonly tokens: CompiledTokenSet;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const base: PrimitiveStyle = {
      width: "100%",
      display: "flex",
      justifyContent: "center",
      paddingInline: options.isFloating ? (options.tokens.spacing["4"] ?? 16) : 0,
      paddingBottom: options.isFloating ? (options.tokens.spacing["3"] ?? 12) : 0,
      boxSizing: "border-box",
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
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
}
