import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface ImageStyles {
  readonly frameStyle: PrimitiveStyle;
  readonly pressableFrameStyle: PrimitiveStyle;
  readonly motionContainerStyle: PrimitiveStyle;
  readonly fallbackWrapperStyle: PrimitiveStyle;
  readonly fallbackInnerStyle: PrimitiveStyle;
  readonly fallbackTextStyle: PrimitiveStyle;
  readonly fallbackIconColor: string;
  readonly mediaStyle: PrimitiveStyle;
}
