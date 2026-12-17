import type { ImageCropCorner } from "./image_crop_corner.js";
import type { ImageCropInsets } from "./image_crop_insets.js";

export interface ImageCropCornerSession {
  readonly corner: ImageCropCorner;
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly startInsets: ImageCropInsets;
  atBoundary: boolean;
}
