import { BaseStyleResolver } from "@voloux/ui/core";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

export class SwipeableRowStyleResolver extends BaseStyleResolver<
  { readonly style?: PrimitiveStyle | undefined },
  PrimitiveStyle
> {
  static resolveContainerStyle(style?: PrimitiveStyle): PrimitiveStyle {
    const base: PrimitiveStyle = {
      position: "relative",
      overflow: "hidden",
      display: "flex",
      flexDirection: "row",
      alignItems: "stretch",
      width: "100%",
      boxSizing: "border-box",
      userSelect: "none",
      touchAction: "pan-y pinch-zoom",
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }

  resolve(input: { readonly style?: PrimitiveStyle | undefined }): PrimitiveStyle {
    return SwipeableRowStyleResolver.resolveContainerStyle(input.style);
  }
}
