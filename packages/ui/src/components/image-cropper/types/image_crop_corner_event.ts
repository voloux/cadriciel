export interface ImageCropCornerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly pointerId?: number | undefined;
  readonly stopPropagation?: (() => void) | undefined;
  readonly currentTarget?: unknown;
}
