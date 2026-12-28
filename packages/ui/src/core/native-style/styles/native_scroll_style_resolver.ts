import { BaseStyleResolver } from "../../mvc/styles/base_style_resolver.js";

import type { NativeFlow } from "../types/native_flow.js";
import type { NativeScrollAxis } from "../types/native_scroll_axis.js";

/**
 * A React Native `View` never scrolls, whatever its `overflow`. A box that scrolls on the web is
 * therefore two there: a frame that keeps the size and the look, and a `ScrollView` inside it whose
 * content takes over the padding and the layout.
 */
export class NativeScrollStyleResolver extends BaseStyleResolver<
  object,
  NativeScrollAxis | undefined
> {
  static readonly #CONTENT_KEY =
    /^(?:padding.*|gap|rowGap|columnGap|flexDirection|flexWrap|alignItems|alignContent|justifyContent)$/u;

  /** The axis in which a box with this web style scrolls. Boxes that scroll in both scroll down. */
  static resolveAxis(style: {
    readonly overflow?: unknown;
    readonly overflowX?: unknown;
    readonly overflowY?: unknown;
  }): NativeScrollAxis | undefined {
    const { overflow, overflowX = overflow, overflowY = overflow } = style;
    if (NativeScrollStyleResolver.#isScrolling(overflowY)) {
      return "vertical";
    }
    return NativeScrollStyleResolver.#isScrolling(overflowX) ? "horizontal" : undefined;
  }

  /**
   * Whether a box with this web style scrolls a flex column. Browsers squash items that clip their
   * own content before such a box starts to scroll, which React Native never does.
   */
  static isScrollingColumn(style: {
    readonly display?: unknown;
    readonly flexDirection?: unknown;
    readonly overflow?: unknown;
    readonly overflowX?: unknown;
    readonly overflowY?: unknown;
  }): boolean {
    const { display, flexDirection } = style;
    return (
      NativeScrollStyleResolver.resolveAxis(style) === "vertical" &&
      (display === "flex" || display === "inline-flex") &&
      (flexDirection === "column" || flexDirection === "column-reverse")
    );
  }

  /** What the frame keeps of `viewStyle`, the native form of `style`. */
  static resolveFrame(
    style: object,
    viewStyle: Readonly<Record<string, unknown>>,
  ): Readonly<Record<string, unknown>> {
    if (NativeScrollStyleResolver.resolveAxis(style) === undefined) {
      return viewStyle;
    }
    return {
      // Boxes that scroll can always get smaller than their content.
      flexShrink: 1,
      ...Object.fromEntries(
        Object.entries(viewStyle).filter(
          ([key]) => !NativeScrollStyleResolver.#CONTENT_KEY.test(key),
        ),
      ),
      overflow: "hidden",
    };
  }

  /** What the content of the `ScrollView` takes over. It fills a frame that has its own size. */
  static resolveContent(
    viewStyle: Readonly<Record<string, unknown>>,
    axis: NativeScrollAxis,
    frame: NativeFlow,
  ): Readonly<Record<string, unknown>> {
    const hugsContent = axis === "horizontal" ? frame.hugsWidth : frame.hugsHeight;
    return {
      flexDirection: "column",
      ...(hugsContent ? {} : { flexGrow: 1 }),
      ...Object.fromEntries(
        Object.entries(viewStyle).filter(([key]) =>
          NativeScrollStyleResolver.#CONTENT_KEY.test(key),
        ),
      ),
    };
  }

  /**
   * The growth of a `ScrollView`. It fills its container by default, but where the size of the
   * container comes from the content, React Native would then give the container all the room there
   * is. `hugsContent` tells whether that is the case in the direction in which the container places
   * its items.
   */
  static resolveGrowth(
    hugsContent: boolean,
    viewStyle: Readonly<Record<string, unknown>> = {},
  ): Readonly<Record<string, unknown>> {
    return hugsContent && viewStyle.flex === undefined && viewStyle.flexGrow === undefined
      ? { flexGrow: 0 }
      : {};
  }

  static showsIndicator(style: { readonly scrollbarWidth?: unknown }): boolean {
    return style.scrollbarWidth !== "none";
  }

  static #isScrolling(value: unknown): boolean {
    return value === "auto" || value === "scroll";
  }

  resolve(style: object): NativeScrollAxis | undefined {
    return NativeScrollStyleResolver.resolveAxis(style);
  }
}
