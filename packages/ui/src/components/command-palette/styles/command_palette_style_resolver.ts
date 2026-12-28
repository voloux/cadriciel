import {
  FontWeightStyleResolver,
  PanelSizeStyleResolver,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SchemeTokenSet } from "@voloux/ui/tokens";

import type { PanelStyles } from "../../../shared/index.js";

export class CommandPaletteStyleResolver {
  /** Closer to the top of a low window, such as a phone on its side. */
  static readonly TOP = "min(72px, 10dvh)";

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

  static resolvePanelStyles(options: {
    readonly fontFamily: string;
    readonly isMotionReduced: boolean;
    readonly isExiting: boolean;
    /** Room below the panel, with the one that the keyboard takes. */
    readonly bottom: number;
    readonly style?: PrimitiveStyle | undefined;
  }): PanelStyles {
    let animation: string | undefined;
    if (!options.isMotionReduced) {
      animation = options.isExiting
        ? "vx-scale-out var(--vx-motion-duration-exit) var(--vx-motion-ease-exit) forwards"
        : "vx-scale-in var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)";
    }
    const { frame, panel } = PanelSizeStyleResolver.split({
      style: options.style,
      own: {
        width: "100%",
        maxWidth: 560,
        maxHeight: `calc(100dvh - ${CommandPaletteStyleResolver.TOP} - ${String(options.bottom)}px)`,
      },
    });
    return {
      frame,
      panel: {
        display: "flex",
        flexDirection: "column",
        flexShrink: 1,
        width: "100%",
        overflow: "hidden",
        fontFamily: options.fontFamily,
        animation,
        ...panel,
      },
    };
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
