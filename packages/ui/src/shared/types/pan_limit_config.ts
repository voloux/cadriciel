import type { PointerPoint } from "./pointer_point.js";

export interface PanLimitConfig {
  readonly limitPan?: ((pan: PointerPoint, zoom: number) => PointerPoint) | undefined;
  readonly onPanChange: (nextX: number, nextY: number, zoom: number) => void;
}
