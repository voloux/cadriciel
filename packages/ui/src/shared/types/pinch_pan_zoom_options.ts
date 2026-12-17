export interface PinchPanZoomOptions {
  readonly zoom: number;
  readonly minZoom?: number | undefined;
  readonly maxZoom?: number | undefined;
  readonly panX: number;
  readonly panY: number;
  readonly enabled?: boolean | undefined;
  readonly onZoomChange: (nextZoom: number) => void;
  readonly onPanChange: (nextX: number, nextY: number) => void;
  readonly onDoubleTap?: ((clientX: number, clientY: number) => void) | undefined;
}
