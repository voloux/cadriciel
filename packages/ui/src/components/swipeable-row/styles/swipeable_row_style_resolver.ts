import { BaseStyleResolver } from "@voloux/ui/core";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

export class SwipeableRowStyleResolver extends BaseStyleResolver<
  { readonly style?: PrimitiveStyle | undefined },
  PrimitiveStyle
> {
  /**
   * The row cuts its content off while that slides. At rest, the shadows and focus rings of the
   * content may reach past the row, unless the app gave it round corners.
   */
  static resolveContainerStyle(style: PrimitiveStyle = {}, isSliding = true): PrimitiveStyle {
    const hasRadius = Object.entries(style).some(
      ([name, value]) => name.endsWith("Radius") && value !== undefined && value !== 0,
    );
    return {
      position: "relative",
      overflow: isSliding || hasRadius ? "hidden" : "visible",
      display: "flex",
      flexDirection: "row",
      alignItems: "stretch",
      width: "100%",
      boxSizing: "border-box",
      userSelect: "none",
      touchAction: "pan-y pinch-zoom",
      ...style,
    };
  }

  resolve(input: { readonly style?: PrimitiveStyle | undefined }): PrimitiveStyle {
    return SwipeableRowStyleResolver.resolveContainerStyle(input.style);
  }
}
