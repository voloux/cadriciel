import type { PrimitiveStyle } from "@voloux/ui/primitives";

export class FittedWidthStyleResolver {
  static readonly #LENGTH = /^\d*\.?\d+(?:px|r?em)$/u;

  /**
   * A width that an app gives. Like that of a plain image, it holds next to long text, but it never
   * exceeds the container. A share of the container still gives way.
   */
  static resolveGiven(width: number | string): PrimitiveStyle {
    const isLength = typeof width === "number" || FittedWidthStyleResolver.#LENGTH.test(width);
    return { width, maxWidth: "100%", ...(isLength ? { flexShrink: 0 } : {}) };
  }

  /**
   * The width of a control that is as wide everywhere, but shrinks with a narrower container. Needs
   * a `MinimumWidth` inside, which keeps the width in containers that hug the control.
   */
  static resolve(widthPx: number): PrimitiveStyle {
    return {
      // A plain width would hold flex items and `1fr` columns open. React Native reads the pixels.
      width: `min(${String(widthPx)}px, 100%)`,
      maxWidth: "100%",
    };
  }
}
