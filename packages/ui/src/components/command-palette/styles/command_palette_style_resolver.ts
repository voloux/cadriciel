import { FontWeightStyleResolver, SurfaceEffectsResolver } from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SchemeTokenSet } from "@voloux/ui/tokens";

export class CommandPaletteStyleResolver {
  static resolveBackdropStyle(options: {
    readonly config: ResolvedVolouxConfig;
    readonly schemeTokens: SchemeTokenSet;
    readonly reducedTransparency: boolean;
  }): PrimitiveStyle & { readonly WebkitBackdropFilter?: string | undefined } {
    return SurfaceEffectsResolver.resolveBackdropBlurStyle({
      scrim: options.schemeTokens.scrim,
      backdropBlur: options.config.defaults.sheet.backdropBlur,
      reducedTransparency: options.reducedTransparency,
    });
  }

  static resolveDialogStyle(options: {
    readonly fontFamily: string;
    readonly isMotionReduced: boolean;
    readonly isExiting: boolean;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    let dialogAnimation: string | undefined;
    if (!options.isMotionReduced) {
      dialogAnimation = options.isExiting
        ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
        : "vx-scale-in var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
    }
    const base: PrimitiveStyle = {
      width: "100%",
      maxWidth: 560,
      display: "flex",
      flexDirection: "column",
      overflow: "hidden",
      fontFamily: options.fontFamily,
      animation: dialogAnimation,
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
  }

  static resolveScrimAnimation(isMotionReduced: boolean, isExiting: boolean): string | undefined {
    if (isMotionReduced) {
      return undefined;
    }
    return isExiting
      ? "vx-fade-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
      : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)";
  }

  static resolvePageAnimation(
    isMotionReduced: boolean,
    pageDirection: "push" | "pop" | "none",
  ): string | undefined {
    if (isMotionReduced) {
      return undefined;
    }
    if (pageDirection === "push") {
      return "vx-slide-left var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
    }
    if (pageDirection === "pop") {
      return "vx-slide-right var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
    }
    return undefined;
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
