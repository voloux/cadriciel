import type { ImageCropInsets } from "./image_crop_insets.js";
import type { ImageCropStageSize } from "./image_crop_stage_size.js";

export interface ImageCropperState {
  readonly activeZoom: number;
  readonly activeRotation: number;
  readonly activeStraighten: number;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly cropInsets: ImageCropInsets;
  readonly measuredStage: ImageCropStageSize | null;
  /** Width by height of the picture, once its file is loaded. */
  readonly pictureRatio: number | null;
  readonly stageWidth: number;
  readonly stageHeight: number;
  readonly safeAspectRatio: number;
  readonly cropWidthPx: number;
  readonly cropHeightPx: number;
  readonly totalAngle: number;
  readonly minZoom: number;
  readonly maxZoom: number;
  readonly circularMask: boolean;
  readonly viewportFocused: boolean;
  readonly isResizingFrame: boolean;
  readonly isManipulating: boolean;
  readonly hoveredControl: string | null;
  readonly focusedControl: string | null;
  readonly reducedMotion: boolean;
}
