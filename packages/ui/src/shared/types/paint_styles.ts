import type { PrimitiveStyle } from "@voloux/ui/primitives";

/** The style that an app gives a component whose painted surface covers its outermost box. */
export interface PaintStyles {
  /** For the outermost box: everything that does not paint. */
  readonly outer: PrimitiveStyle;
  /** For the painted surface: colors, borders, corners, and shadows. */
  readonly paint: PrimitiveStyle;
  /** Only the corners, for a box that draws a focus ring around the painted surface. */
  readonly corners: PrimitiveStyle;
  /** The background color, if it can be read, so that the texts on the surface can suit it. */
  readonly fill: string | undefined;
}
