import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface ButtonTextStyle {
  readonly fontWeight: NonNullable<PrimitiveStyle["fontWeight"]>;
  readonly textTransform: "uppercase" | undefined;
  readonly letterSpacing: string;
}
