import type { PrimitiveStyle } from "@voloux/ui/primitives";

export class FittedWidthStyleResolver {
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
