import { BorderStyleResolver, FontWeightStyleResolver } from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceEmphasis, SurfaceTier } from "@voloux/ui/surface";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

export class TopAppBarStyleResolver {
  static resolveSurfaceProps(
    config: ResolvedVolouxConfig,
    isScrolled: boolean,
  ): { readonly tier: SurfaceTier; readonly emphasis: SurfaceEmphasis } {
    const scrolledEmphasis: SurfaceEmphasis =
      config.surface.material === "liquid-glass" || config.surface.material === "frosted"
        ? "glass"
        : "soft";
    return {
      tier: isScrolled ? "floating" : "canvas",
      emphasis: isScrolled ? scrolledEmphasis : "ghost",
    };
  }

  static resolveHeaderStyle(options: {
    readonly isSticky: boolean;
    readonly config: ResolvedVolouxConfig;
    readonly style: PrimitiveStyle;
  }): PrimitiveStyle {
    const { isSticky, config, style } = options;
    return {
      position: isSticky ? "sticky" : "relative",
      top: isSticky ? 0 : undefined,
      zIndex: isSticky ? config.layout.zIndex.sticky : undefined,
      width: "100%",
      boxSizing: "border-box",
      ...style,
    };
  }

  /**
   * Only the edge towards the page has a line. It always takes its room, so no scrolling moves the
   * page.
   */
  static resolveBarStyle(options: {
    readonly isScrolled: boolean;
    readonly tokens: CompiledTokenSet;
    readonly schemeTokens: SchemeTokenSet;
  }): PrimitiveStyle {
    const { isScrolled, tokens, schemeTokens } = options;
    return {
      width: "100%",
      boxSizing: "border-box",
      ...BorderStyleResolver.resolveEdge(
        "Bottom",
        BorderStyleResolver.resolveWidth(tokens),
        isScrolled
          ? BorderStyleResolver.resolveColor(tokens, schemeTokens, schemeTokens.borderSubtle)
          : "transparent",
      ),
    };
  }

  static resolveFontWeights(config: ResolvedVolouxConfig): {
    readonly regular: NonNullable<PrimitiveStyle["fontWeight"]>;
    readonly semibold: NonNullable<PrimitiveStyle["fontWeight"]>;
    readonly bold: NonNullable<PrimitiveStyle["fontWeight"]>;
  } {
    return {
      regular: FontWeightStyleResolver.resolve(config.typography.weights.regular),
      semibold: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
      bold: FontWeightStyleResolver.resolve(config.typography.weights.bold),
    };
  }
}
