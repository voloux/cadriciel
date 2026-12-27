import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface DrawerPanelStyles {
  /** For the painted panel, which reaches the edges of the window. */
  readonly surface: PrimitiveStyle;
  /** For the box that keeps header, content, and footer away from a notch. */
  readonly parts: PrimitiveStyle;
}
