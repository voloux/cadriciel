import { TextScaleResolver } from "@voloux/ui/tokens";

import { ComponentTokenOverrideResolver, FontWeightStyleResolver } from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

export class BreadcrumbsStyleResolver {
  static readonly #ELLIPSIS_WIDTH = 28;
  static readonly #SEPARATOR_SIZE = 14;

  static resolveEllipsisWidth(tokens: CompiledTokenSet): number {
    return TextScaleResolver.resolveRoom(tokens, BreadcrumbsStyleResolver.#ELLIPSIS_WIDTH);
  }

  static resolveSeparatorSize(tokens: CompiledTokenSet): number {
    return TextScaleResolver.resolve(tokens, BreadcrumbsStyleResolver.#SEPARATOR_SIZE);
  }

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

  static resolveHiddenItemRadius(tokens: CompiledTokenSet): number {
    return ComponentTokenOverrideResolver.resolveRowRadius(
      tokens,
      "popoverRadius",
      tokens.radii.lg,
      tokens.spacing["1"] ?? 4,
    );
  }
}
