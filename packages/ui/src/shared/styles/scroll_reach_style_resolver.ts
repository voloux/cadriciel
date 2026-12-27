import { NativeTextStyleResolver, WebStyleNormalizer } from "@voloux/ui/core";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ScrollReachInput } from "../types/scroll_reach_input.js";

/**
 * Lets the part of a panel that scrolls reach the edges of the panel, and a little into the gap to
 * a header or footer, while the content stays in place. A box that scrolls cuts off whatever sticks
 * out of it: the focus ring and the shadow of a button as wide as the panel would end at its
 * sides.
 */
export class ScrollReachStyleResolver {
  static resolve(input: ScrollReachInput): PrimitiveStyle {
    const { panelStyle, hasHeader, hasFooter, reach, direction } = input;
    const [top, right, bottom, left] = WebStyleNormalizer.readPadding(panelStyle, direction).map(
      (side) => ScrollReachStyleResolver.#toPixels(side, reach),
    );
    const gap = ScrollReachStyleResolver.#toPixels(panelStyle.rowGap ?? panelStyle.gap, reach);
    const above = hasHeader ? Math.min(gap, reach) : (top ?? 0);
    const below = hasFooter ? Math.min(gap, reach) : (bottom ?? 0);
    return {
      marginTop: 0 - above,
      marginRight: 0 - (right ?? 0),
      marginBottom: 0 - below,
      marginLeft: 0 - (left ?? 0),
      paddingTop: above,
      paddingRight: right ?? 0,
      paddingBottom: below,
      paddingLeft: left ?? 0,
      // Browsers scroll the focused control to the very edge otherwise, without its ring.
      scrollPaddingTop: above,
      scrollPaddingBottom: below,
    };
  }

  /** A length in pixels, or `reach` for one that only the browser can tell. */
  static #toPixels(length: unknown, reach: number): number {
    return length === undefined ? 0 : (NativeTextStyleResolver.parsePixels(length) ?? reach);
  }
}
