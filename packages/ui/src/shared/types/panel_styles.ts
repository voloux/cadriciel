import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface PanelStyles {
  /** For the box that the dialog places in the window. */
  readonly frame: PrimitiveStyle;
  /** For the painted panel, which fills the frame. */
  readonly panel: PrimitiveStyle;
}
