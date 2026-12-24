import type { PrimitiveStyle } from "@voloux/ui/primitives";

/**
 * Makes a side panel as tall as its container.
 *
 * A plain `height: 100%` only works while the container has a fixed height, and it switches off the
 * stretching of flex and grid containers. Limits fill a fixed container just the same, keep long
 * content scrolling inside, and leave an app shell that only sets `min-height` free to stretch it.
 */
export class FillHeightStyleResolver {
  static resolve(override: PrimitiveStyle | undefined): PrimitiveStyle {
    return override?.height === undefined ? { minHeight: "100%", maxHeight: "100%" } : {};
  }
}
