export interface ImageCropValue {
  readonly zoom: number;
  readonly rotation: number;
  readonly straightenAngle: number;
  readonly offsetX: number;
  readonly offsetY: number;
  /** The crop frame, as parts of the stage from 0 to 1. */
  readonly frame?:
    | { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
    | undefined;
  /** The size of the stage in the pixels that `offsetX` and `offsetY` are given in. */
  readonly stage?: { readonly width: number; readonly height: number } | undefined;
}
