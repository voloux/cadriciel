import type { PrimitiveStyle } from "@voloux/ui/primitives";

export class ActionSheetStyleResolver {
  /**
   * Rows at the ends of a panel take the curve of its inner edge. The panel clips its corners,
   * which would cut off a square focus ring.
   */
  static resolveRowCorners(options: {
    readonly panelRadius: number;
    readonly borderWidth: number;
    readonly isFirst: boolean;
    readonly isLast: boolean;
  }): PrimitiveStyle {
    const radius = Math.max(0, options.panelRadius - options.borderWidth);
    const top = options.isFirst ? radius : 0;
    const bottom = options.isLast ? radius : 0;
    return {
      borderTopLeftRadius: top,
      borderTopRightRadius: top,
      borderBottomLeftRadius: bottom,
      borderBottomRightRadius: bottom,
    };
  }
}
