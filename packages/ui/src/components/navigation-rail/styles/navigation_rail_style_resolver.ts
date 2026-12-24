import { FillHeightStyleResolver, FontWeightStyleResolver } from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

export class NavigationRailStyleResolver {
  static readonly #REFERENCE_LABEL_SIZE_PX = 12;
  static readonly #COLLAPSED_LABEL_WIDTH_PX = 64;
  static readonly #COLLAPSED_LABEL_MAX_WIDTH_PX = 88;
  static readonly #EXPANDED_WIDTH_PX = 220;

  static resolveContainerStyle(options: {
    readonly isExpanded: boolean;
    readonly isMotionReduced: boolean;
    readonly tokens: CompiledTokenSet;
    readonly style?: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const { tokens, isExpanded } = options;
    const collapsedWidth =
      NavigationRailStyleResolver.#scaleWithText(
        tokens,
        NavigationRailStyleResolver.#COLLAPSED_LABEL_WIDTH_PX,
      ) +
      NavigationRailStyleResolver.resolvePadding(tokens, false) * 2;
    const base: PrimitiveStyle = {
      width: isExpanded
        ? NavigationRailStyleResolver.#scaleWithText(
            tokens,
            NavigationRailStyleResolver.#EXPANDED_WIDTH_PX,
          )
        : collapsedWidth,
      // Longer labels, in other languages or fonts, widen the collapsed rail.
      minWidth: isExpanded || options.style?.width !== undefined ? undefined : "min-content",
      ...FillHeightStyleResolver.resolve(options.style),
      display: "flex",
      flexDirection: "column",
      boxSizing: "border-box",
      transition: !options.isMotionReduced
        ? "width var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
        : undefined,
    };
    if (options.style !== undefined) {
      return { ...base, ...options.style };
    }
    return base;
  }

  static resolvePadding(tokens: CompiledTokenSet, isExpanded: boolean): number {
    return isExpanded ? (tokens.spacing["2"] ?? 8) : (tokens.spacing["1.5"] ?? 6);
  }

  /** A label under an icon grows with the rail up to this width, then ends in an ellipsis. */
  static resolveCollapsedLabelMaxWidth(tokens: CompiledTokenSet): number {
    return NavigationRailStyleResolver.#scaleWithText(
      tokens,
      NavigationRailStyleResolver.#COLLAPSED_LABEL_MAX_WIDTH_PX,
    );
  }

  static #scaleWithText(tokens: CompiledTokenSet, px: number): number {
    const scale =
      tokens.typography.xs.fontSize / NavigationRailStyleResolver.#REFERENCE_LABEL_SIZE_PX;
    return Math.round(px * Math.max(1, scale));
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
