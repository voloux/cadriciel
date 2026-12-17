import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ImageFit } from "./image_fit.js";

export interface ImageProps {
  readonly src: string;
  readonly alt: string;
  readonly aspectRatio?: number | string | undefined;
  readonly fit?: ImageFit | undefined;
  readonly width?: number | string | undefined;
  readonly height?: number | string | undefined;
  readonly placeholderColor?: string | undefined;
  readonly radius?: number | undefined;
  readonly fallback?: ReactNode | undefined;
  readonly loading?: "lazy" | "eager" | undefined;
  readonly decorative?: boolean | undefined;
  readonly onPress?: (() => void) | undefined;
  readonly onLoad?: (() => void) | undefined;
  readonly onError?: (() => void) | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
