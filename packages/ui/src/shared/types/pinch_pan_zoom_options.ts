import type { PointerPoint } from "./pointer_point.js";

export interface PinchPanZoomOptions {
  readonly zoom: number;
  readonly minZoom?: number | undefined;
  readonly maxZoom?: number | undefined;
  readonly panX: number;
  readonly panY: number;
  readonly enabled?: boolean | undefined;
  /** Rounds the zoom of a pinch to one that the content can have, such as a whole map level. */
  readonly snapZoom?: ((zoom: number) => number) | undefined;
  /** Returns the nearest place that the content may have at a zoom, which keeps it in reach. */
  readonly limitPan?: ((pan: PointerPoint, zoom: number) => PointerPoint) | undefined;
  readonly onZoomChange: (nextZoom: number) => void;
  /** Hears of the new place, and of the zoom that it belongs to. */
  readonly onPanChange: (nextX: number, nextY: number, zoom: number) => void;
  /**
   * Replaces the zoom to 200% and back to 100%. `anchor` is the place of the tap, measured from the
   * middle of the element.
   */
  readonly onDoubleTap?:
    | ((clientX: number, clientY: number, anchor?: PointerPoint) => void)
    | undefined;
}
