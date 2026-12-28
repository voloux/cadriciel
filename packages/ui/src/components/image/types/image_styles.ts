import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface ImageStyles {
  readonly frameStyle: PrimitiveStyle;
  readonly pressableFrameStyle: PrimitiveStyle;
  readonly motionContainerStyle: PrimitiveStyle;
  /** The box of the picture in a frame with an aspect ratio. */
  readonly contentStyle: PrimitiveStyle | undefined;
  readonly fallbackWrapperStyle: PrimitiveStyle;
  readonly fallbackInnerStyle: PrimitiveStyle;
  readonly fallbackTextStyle: PrimitiveStyle;
  readonly fallbackIconColor: string;
  readonly mediaStyle: PrimitiveStyle;
}
