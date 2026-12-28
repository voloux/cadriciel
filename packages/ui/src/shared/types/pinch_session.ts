import type { PointerPoint } from "./pointer_point.js";

export interface PinchSession {
  /** The middle of the element in the window, from which the other points are measured. */
  readonly origin: PointerPoint;
  readonly initialDistance: number;
  readonly initialScale: number;
  readonly initialMidpoint: PointerPoint;
  readonly initialOffset: PointerPoint;
}
