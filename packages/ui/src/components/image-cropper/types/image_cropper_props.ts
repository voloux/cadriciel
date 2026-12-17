import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ImageCropValue } from "./image_crop_value.js";

export interface ImageCropperProps {
  readonly src: string;
  readonly alt: string;
  readonly aspectRatio?: number | undefined;
  readonly circularMask?: boolean | undefined;
  readonly zoom?: number | undefined;
  readonly rotation?: number | undefined;
  readonly straightenAngle?: number | undefined;
  readonly minZoom?: number | undefined;
  readonly maxZoom?: number | undefined;
  readonly onCropChange?: ((crop: ImageCropValue) => void) | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
