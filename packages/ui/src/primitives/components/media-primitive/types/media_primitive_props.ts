import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { MediaNaturalSize } from "./media_natural_size.js";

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
  /** Called once for each `src`, with the size of the picture's file or `null` where it has none. */
  readonly onLoad?: ((naturalSize: MediaNaturalSize | null) => void) | undefined;
  /** Called once for each `src` that cannot be shown. */
  readonly onError?: (() => void) | undefined;
}
