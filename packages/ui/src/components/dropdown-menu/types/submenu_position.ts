import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface SubmenuPosition {
  readonly style: PrimitiveStyle;
  readonly transformOrigin: string;
  readonly maxHeight: number;
  readonly needsScroll: boolean;
  readonly onMeasure: (rect: BoundingRect) => void;
}
