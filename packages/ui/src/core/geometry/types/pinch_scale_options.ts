import type { CartesianPoint } from "./cartesian_point.js";

export interface PinchScaleOptions {
  readonly pointerA: CartesianPoint;
  readonly pointerB: CartesianPoint;
  readonly initialDistance: number;
  readonly initialScale?: number | undefined;
  readonly minScale?: number | undefined;
  readonly maxScale?: number | undefined;
  readonly initialMidpoint?: CartesianPoint | undefined;
  readonly initialOffset?: CartesianPoint | undefined;
}
