import type { CartesianPoint } from "../types/cartesian-point.js";
import type { PinchScaleResult } from "../types/pinch-scale-result.js";

export function computePinchScale(options: {
  readonly pointerA: CartesianPoint;
  readonly pointerB: CartesianPoint;
  readonly initialDistance: number;
  readonly initialScale?: number | undefined;
  readonly minScale?: number | undefined;
  readonly maxScale?: number | undefined;
  readonly initialMidpoint?: CartesianPoint | undefined;
  readonly initialOffset?: CartesianPoint | undefined;
}): PinchScaleResult {
  const distance = Math.hypot(
    options.pointerB.x - options.pointerA.x,
    options.pointerB.y - options.pointerA.y,
  );
  const midpoint: CartesianPoint = {
    x: (options.pointerA.x + options.pointerB.x) / 2,
    y: (options.pointerA.y + options.pointerB.y) / 2,
  };

  const safeInitialDistance = options.initialDistance > 0 ? options.initialDistance : 1;
  const scaleRatio = distance > 0 ? distance / safeInitialDistance : 1;

  const initialScale = options.initialScale ?? 1;
  const minScale = options.minScale ?? 0.5;
  const maxScale = options.maxScale ?? 4;
  const safeInitialScale = initialScale > 0 ? initialScale : 1;

  const scale = Math.min(maxScale, Math.max(minScale, initialScale * scaleRatio));

  const initialMidpoint = options.initialMidpoint ?? midpoint;
  const initialOffset = options.initialOffset ?? { x: 0, y: 0 };

  const offsetX = midpoint.x - ((initialMidpoint.x - initialOffset.x) / safeInitialScale) * scale;
  const offsetY = midpoint.y - ((initialMidpoint.y - initialOffset.y) / safeInitialScale) * scale;

  return { distance, midpoint, scaleRatio, scale, offsetX, offsetY };
}
