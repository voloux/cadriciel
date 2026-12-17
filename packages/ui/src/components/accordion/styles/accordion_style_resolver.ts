import { BaseStyleResolver } from "@voloux/ui/core";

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

  static resolveTriggerBackground(
    isPressed: boolean,
    isHovered: boolean,
    schemeTokens: SchemeTokenSet,
  ): string {
    if (isPressed) {
      return schemeTokens.ramps.neutral.step3;
    }
    if (isHovered) {
      return schemeTokens.ramps.neutral.step2;
    }
    return "transparent";
  }

  resolve(input: { readonly style?: PrimitiveStyle | undefined }): PrimitiveStyle {
    return AccordionStyleResolver.resolveContainerStyle(input.style);
  }
}
