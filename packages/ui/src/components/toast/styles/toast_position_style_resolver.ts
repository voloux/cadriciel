import { BaseStyleResolver } from "@voloux/ui/core";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ToastPositionStyleInput } from "../types/toast_position_style_input.js";

export class ToastPositionStyleResolver extends BaseStyleResolver<
  ToastPositionStyleInput,
  PrimitiveStyle
> {
  static readonly #MAX_WIDTH = 420;

  static resolve(input: ToastPositionStyleInput): PrimitiveStyle {
    const { tokens, position, zIndex, isInline = false } = input;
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

    const layout: PrimitiveStyle = {
      display: "flex",
      flexDirection: isTop ? "column" : "column-reverse",
      alignItems,
      gap: tokens.spacing["2"] ?? 8,
      boxSizing: "border-box",
    };
    if (isInline) {
      return { ...layout, maxWidth: ToastPositionStyleResolver.#MAX_WIDTH };
    }

    return {
      ...layout,
      position: "fixed",
      top: isTop ? inset : undefined,
      bottom: isTop ? undefined : inset,
      left: isCenter ? "50%" : undefined,
      insetInlineStart: isStart ? inset : undefined,
      insetInlineEnd: isEnd ? inset : undefined,
      transform: isCenter ? "translateX(-50%)" : undefined,
      zIndex: zIndex ?? 900,
      // Only half of the window lies to the right of its middle.
      width: isCenter ? "max-content" : undefined,
      // On a phone, toasts keep the same distance to both edges of the window.
      maxWidth: `min(${String(ToastPositionStyleResolver.#MAX_WIDTH)}px, calc(100vw - ${String(2 * inset)}px))`,
    };
  }

  resolve(input: ToastPositionStyleInput): PrimitiveStyle {
    return ToastPositionStyleResolver.resolve(input);
  }
}
