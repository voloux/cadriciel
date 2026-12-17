import { BaseStyleResolver } from "@voloux/ui/core";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ToastPositionStyleInput } from "../types/toast_position_style_input.js";

export class ToastPositionStyleResolver extends BaseStyleResolver<
  ToastPositionStyleInput,
  PrimitiveStyle
> {
  static resolve(input: ToastPositionStyleInput): PrimitiveStyle {
    const { tokens, position, zIndex } = input;
    const inset = tokens.spacing["4"] ?? 16;
    const isTop = position.startsWith("top-");
    const isStart = position.endsWith("-start");
    const isEnd = position.endsWith("-end");
    const isCenter = !isStart && !isEnd;

    let alignItems: PrimitiveStyle["alignItems"] = "center";
    if (isStart) {
      alignItems = "flex-start";
    } else if (isEnd) {
      alignItems = "flex-end";
    }

    return {
      position: "fixed",
      top: isTop ? inset : undefined,
      bottom: isTop ? undefined : inset,
      left: isCenter ? "50%" : undefined,
      insetInlineStart: isStart ? inset : undefined,
      insetInlineEnd: isEnd ? inset : undefined,
      transform: isCenter ? "translateX(-50%)" : undefined,
      display: "flex",
      flexDirection: isTop ? "column" : "column-reverse",
      alignItems,
      gap: tokens.spacing["2"] ?? 8,
      zIndex: zIndex ?? 900,
      maxWidth: 420,
      boxSizing: "border-box",
    };
  }

  resolve(input: ToastPositionStyleInput): PrimitiveStyle {
    return ToastPositionStyleResolver.resolve(input);
  }
}
