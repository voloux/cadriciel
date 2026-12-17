export interface ImageCropValue {
  readonly zoom: number;
  readonly rotation: number;
  readonly straightenAngle: number;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly frame?:
    | { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
    | undefined;
}
