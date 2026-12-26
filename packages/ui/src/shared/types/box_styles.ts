import type { PrimitiveStyle } from "@voloux/ui/primitives";

/** The style that an app gives a component, split for the boxes that the component is made of. */
export interface BoxStyles {
  /** For the outermost box: what sizes the component and places it among its neighbors. */
  readonly outer: PrimitiveStyle;
  /** For every box inside it: fills the size that the outermost one gets. */
  readonly fill: PrimitiveStyle;
  /** For the painted box: everything else. */
  readonly surface: PrimitiveStyle;
}
