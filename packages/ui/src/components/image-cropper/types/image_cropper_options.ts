export interface ImageCropperOptions {
  readonly aspectRatio: number;
  readonly circularMask: boolean;
  readonly zoom?: number | undefined;
  readonly rotation?: number | undefined;
  readonly straightenAngle?: number | undefined;
  readonly minZoom: number;
  readonly maxZoom: number;
  readonly resizeSnapPx: number;
  readonly reducedMotion: boolean;
}
