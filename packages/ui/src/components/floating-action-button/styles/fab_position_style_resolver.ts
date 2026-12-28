import { BaseStyleResolver } from "@voloux/ui/core";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { FabPositionStyleInput } from "../types/fab_position_style_input.js";
import type { FloatingActionButtonPosition } from "../types/floating_action_button_position.js";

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

  /**
   * The button and its actions stand on the side of the window where the button is, and above each
   * other in the middle, where wider actions would push it aside.
   */
  static resolveAlignment(
    position: FloatingActionButtonPosition,
  ): "center" | "flex-end" | "flex-start" {
    if (position === "bottom-center") {
      return "center";
    }
    return position.endsWith("-start") ? "flex-start" : "flex-end";
  }

  /**
   * The actions. Where the window is too low for them, they go on in another column towards the
   * page, or scroll if it is narrow as well.
   */
  static resolveDial(input: {
    readonly position: FloatingActionButtonPosition;
    /** Height that the button and its distances to the edge and to the actions take. */
    readonly taken: number;
    readonly gap: number;
    readonly isNarrow: boolean;
  }): PrimitiveStyle {
    const { position, taken, gap, isNarrow } = input;
    const stack: PrimitiveStyle = {
      display: "flex",
      flexDirection: position.startsWith("top-") ? "column" : "column-reverse",
      gap,
    };
    if (isNarrow) {
      // Room for shadows and focus rings, which a box that scrolls cuts off at its edges.
      const reach = gap;
      return {
        ...stack,
        alignItems: FabPositionStyleResolver.resolveAlignment(position),
        overflowY: "auto",
        margin: 0 - reach,
        padding: reach,
        maxHeight: `calc(100dvh - ${String(taken - 2 * reach)}px)`,
      };
    }
    const alignment = position === "bottom-center" ? "center" : "flex-start";
    return {
      ...stack,
      // Turned around, a column starts at the end, and so do the actions in it.
      flexWrap: position.endsWith("-end") ? "wrap-reverse" : "wrap",
      alignContent: alignment,
      alignItems: alignment,
      maxHeight: `calc(100dvh - ${String(taken)}px)`,
    };
  }

  resolve(input: FabPositionStyleInput): PrimitiveStyle {
    return FabPositionStyleResolver.resolve(input);
  }
}
