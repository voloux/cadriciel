import {
  ButtonRadiusResolver,
  FontWeightStyleResolver,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

export class SkipLinkStyleResolver {
  static resolveLinkStyle(options: {
    readonly focused: boolean;
    readonly isMotionReduced: boolean;
    readonly config: ResolvedVolouxConfig;
    readonly tokens: CompiledTokenSet;
    readonly schemeTokens: SchemeTokenSet;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const motionTransition = !options.isMotionReduced
      ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
      : undefined;

    if (!options.focused) {
      const hiddenStyle: PrimitiveStyle = {
        position: "fixed",
        top: 0,
        insetInlineStart: 0,
        width: 1,
        height: 1,
        padding: 0,
        margin: -1,
        overflow: "hidden",
        whiteSpace: "nowrap",
        borderWidth: 0,
        opacity: 0,
        transform: "translateY(-100%)",
        transition: motionTransition,
      };
      if (options.style !== undefined) {
        return { ...hiddenStyle, ...options.style };
      }
      return hiddenStyle;
    }

    const visibleStyle: PrimitiveStyle = {
      position: "fixed",
      top: options.tokens.spacing["3"] ?? 12,
      insetInlineStart: options.tokens.spacing["3"] ?? 12,
      zIndex: options.config.layout.zIndex.overlay + 10,
      display: "inline-flex",
      padding: 0,
      borderRadius: ButtonRadiusResolver.resolve(options.tokens),
      textDecoration: "none",
      boxShadow: SurfaceEffectsResolver.resolveFocusRingShadow(
        options.config.interaction.focusRing,
        options.schemeTokens,
      ),
      outline: "none",
      opacity: 1,
      transform: "translateY(0)",
      transition: motionTransition,
    };

    if (options.style !== undefined) {
      return { ...visibleStyle, ...options.style };
    }
    return visibleStyle;
  }

  static resolveSemiboldWeight(
    config: ResolvedVolouxConfig,
  ): NonNullable<PrimitiveStyle["fontWeight"]> {
    return FontWeightStyleResolver.resolve(config.typography.weights.semibold);
  }
}
