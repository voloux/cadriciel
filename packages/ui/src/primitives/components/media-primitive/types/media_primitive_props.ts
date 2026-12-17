import type { PrimitiveStyle } from "../../../types/primitive_style.js";

export interface MediaPrimitiveProps {
  readonly src: string;
  readonly alt: string;
  readonly width?: number | string | undefined;
  readonly height?: number | string | undefined;
  readonly objectFit?: "cover" | "contain" | "fill" | "none" | "scale-down" | undefined;
  readonly loading?: "lazy" | "eager" | undefined;
  readonly decorative?: boolean | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly onLoad?: (() => void) | undefined;
  readonly onError?: (() => void) | undefined;
}
