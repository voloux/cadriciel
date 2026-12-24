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
    readonly isScrolled: boolean;
    readonly isMotionReduced: boolean;
    readonly config: ResolvedVolouxConfig;
    readonly tokens: CompiledTokenSet;
    readonly schemeTokens: SchemeTokenSet;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const transitionValue = !options.isMotionReduced
      ? "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-base) var(--vx-motion-ease-standard), backdrop-filter var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
      : undefined;

    const base: PrimitiveStyle = {
      position: options.isSticky ? "sticky" : "relative",
      top: options.isSticky ? 0 : undefined,
      zIndex: options.isSticky ? options.config.layout.zIndex.sticky : undefined,
      width: "100%",
      boxSizing: "border-box",
      borderWidth: 0,
      borderBottomWidth: options.isScrolled ? BorderStyleResolver.resolveWidth(options.tokens) : 0,
      borderStyle: options.isScrolled ? "solid" : undefined,
      borderBottomColor: options.isScrolled
        ? BorderStyleResolver.resolveColor(
            options.tokens,
            options.schemeTokens,
            options.schemeTokens.borderSubtle,
          )
        : "transparent",
      transition: transitionValue,
    };

    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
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
