import { BaseStyleResolver } from "@voloux/ui/core";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { FabPositionStyleInput } from "../types/fab_position_style_input.js";

export class FabPositionStyleResolver extends BaseStyleResolver<
  FabPositionStyleInput,
  PrimitiveStyle
> {
  static resolve(input: FabPositionStyleInput): PrimitiveStyle {
    const { position, offset, zIndex } = input;
    if (position === "bottom-start") {
      return { position: "fixed", bottom: offset, insetInlineStart: offset, zIndex };
    }
    if (position === "bottom-center") {
      return {
        position: "fixed",
        bottom: offset,
        left: "50%",
        transform: "translateX(-50%)",
        zIndex,
      };
    }
    if (position === "top-end") {
      return { position: "fixed", top: offset, insetInlineEnd: offset, zIndex };
    }
    if (position === "top-start") {
      return { position: "fixed", top: offset, insetInlineStart: offset, zIndex };
    }
    return { position: "fixed", bottom: offset, insetInlineEnd: offset, zIndex };
  }

  resolve(input: FabPositionStyleInput): PrimitiveStyle {
    return FabPositionStyleResolver.resolve(input);
  }
}
