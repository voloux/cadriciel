import type { CartesianPoint } from "./cartesian-point.js";

export interface PinchScaleResult {
  readonly distance: number;
  readonly midpoint: CartesianPoint;
  readonly scaleRatio: number;
  readonly scale: number;
  readonly offsetX: number;
  readonly offsetY: number;
}
