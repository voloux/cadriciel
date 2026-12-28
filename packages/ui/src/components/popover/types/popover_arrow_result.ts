import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface PopoverArrowResult {
  readonly left?: number | undefined;
  readonly right?: number | undefined;
  readonly top?: number | undefined;
  readonly bottom?: number | undefined;
  readonly borderStyle: PrimitiveStyle;
  /** Cuts off what lies inside of the panel, where a see-through arrow would be painted twice. */
  readonly clipPath: string;
}
