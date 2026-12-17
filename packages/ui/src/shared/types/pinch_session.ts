import type { PointerPoint } from "./pointer_point.js";

export interface PinchSession {
  readonly initialDistance: number;
  readonly initialScale: number;
  readonly initialMidpoint: PointerPoint;
  readonly initialOffset: PointerPoint;
}
