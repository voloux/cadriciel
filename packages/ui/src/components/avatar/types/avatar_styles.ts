import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface AvatarStyles {
  readonly dimension: number;
  readonly fallbackIconSize: number;
  readonly fallbackColor: string;
  readonly rootStyle: PrimitiveStyle;
  readonly discStyle: PrimitiveStyle;
  readonly initialsStyle: PrimitiveStyle;
  readonly imageStyle: PrimitiveStyle;
  readonly presenceStyle?: PrimitiveStyle | undefined;
  readonly pulseRingStyle?: PrimitiveStyle | undefined;
}
