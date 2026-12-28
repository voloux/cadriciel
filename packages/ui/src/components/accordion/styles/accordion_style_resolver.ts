import { BaseStyleResolver } from "@voloux/ui/core";
import { TonalFillResolver } from "@voloux/ui/tokens";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SchemeTokenSet } from "@voloux/ui/tokens";

export class AccordionStyleResolver extends BaseStyleResolver<
  { readonly style?: PrimitiveStyle | undefined },
  PrimitiveStyle
> {
  static resolveContainerStyle(style?: PrimitiveStyle): PrimitiveStyle {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      width: "100%",
      boxSizing: "border-box",
      overflow: "hidden",
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }

  /** Rounds the outer headers with the card, so their hover fill and focus ring are not cut off. */
  static resolveTriggerCorners(options: {
    readonly radius: number;
    readonly isFirst: boolean;
    readonly isLast: boolean;
  }): PrimitiveStyle {
    const top = options.isFirst ? options.radius : 0;
    const bottom = options.isLast ? options.radius : 0;
    return {
      borderTopLeftRadius: top,
      borderTopRightRadius: top,
      borderBottomLeftRadius: bottom,
      borderBottomRightRadius: bottom,
    };
  }

  static resolveTriggerBackground(
    isPressed: boolean,
    isHovered: boolean,
    schemeTokens: SchemeTokenSet,
  ): string {
    if (isPressed) {
      return TonalFillResolver.resolve(schemeTokens, "medium");
    }
    if (isHovered) {
      return TonalFillResolver.resolve(schemeTokens);
    }
    return "transparent";
  }

  resolve(input: { readonly style?: PrimitiveStyle | undefined }): PrimitiveStyle {
    return AccordionStyleResolver.resolveContainerStyle(input.style);
  }
}
