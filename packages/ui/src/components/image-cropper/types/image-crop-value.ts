export interface ImageCropValue {
  readonly zoom: number;
  readonly rotation: number;
  readonly straightenAngle: number;
  readonly offsetX: number;
  readonly offsetY: number;
  /**
   * Crop frame as fractions (0-1) of the cropper stage, origin top-left. Reported with every
   * change, including when only the frame is resized.
   */
  readonly frame?:
    | { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
    | undefined;
}
