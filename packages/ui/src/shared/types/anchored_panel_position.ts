import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface AnchoredPanelPosition {
  /** `false` while the panel leaves. */
  readonly isOpen: boolean;
  readonly isSheet: boolean;
  readonly opensUpward: boolean;
  /** Height that fits into the window. A taller panel has to scroll its content. */
  readonly maxHeight: number;
  /** Point next to the anchor that the entrance animation starts from. */
  readonly transformOrigin: string;
  /** Style of the positioned element around the panel. */
  readonly style: PrimitiveStyle;
  /** Takes the size of the panel, measured outside of its entrance animation. */
  readonly onMeasure: (rect: BoundingRect) => void;
}
