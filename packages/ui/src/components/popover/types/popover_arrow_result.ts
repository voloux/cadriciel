import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface PopoverArrowResult {
  readonly left?: number | undefined;
  readonly right?: number | undefined;
  readonly top?: number | undefined;
  readonly bottom?: number | undefined;
  readonly borderStyle: PrimitiveStyle;
}
