import { ConfigController } from "@voloux/ui/config";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { PaintStyles } from "../types/paint_styles.js";

/**
 * Splits the style of an app for a component that lays a painted surface over its outermost box. On
 * that box, the surface would hide a color, border, or shadow.
 */
export class PaintStyleResolver {
  static readonly #UNSTYLED: PaintStyles = { outer: {}, paint: {}, corners: {}, fill: undefined };
  static readonly #PAINT = /^(?:background|border|color$|boxShadow|backdropFilter)/u;

  static split(style: PrimitiveStyle | undefined): PaintStyles {
    if (style === undefined) {
      return PaintStyleResolver.#UNSTYLED;
    }
    const entries = Object.entries(style).filter(([, value]) => value !== undefined);
    const outer: PrimitiveStyle = Object.fromEntries(
      entries.filter(([key]) => !PaintStyleResolver.#PAINT.test(key)),
    );
    const paint: PrimitiveStyle = Object.fromEntries(
      entries.filter(([key]) => PaintStyleResolver.#PAINT.test(key)),
    );
    const corners: PrimitiveStyle = Object.fromEntries(
      entries.filter(([key]) => key.endsWith("Radius")),
    );
    const { backgroundColor } = paint;
    return {
      outer,
      paint,
      corners,
      fill: ConfigController.isValidColorInput(backgroundColor) ? backgroundColor : undefined,
    };
  }

  /** For a surface that draws a line on one side: `borderWidth` replaces the width of that side. */
  static apply(base: PrimitiveStyle, paint: PrimitiveStyle): PrimitiveStyle {
    return Object.fromEntries([
      ...Object.entries(base).filter(([key]) => !Object.hasOwn(paint, key)),
      ...Object.entries(paint),
    ]);
  }
}
