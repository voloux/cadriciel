import type { DoubleTapPoint } from "./double_tap_point.js";
import type { DoubleTapZone } from "./double_tap_zone.js";

export interface DoubleTapOptions {
  readonly enabled?: boolean | undefined;
  readonly windowMs?: number | undefined;
  readonly onDoubleTap: (zone: DoubleTapZone, point: DoubleTapPoint) => void;
  readonly onSingleTap?: ((point: DoubleTapPoint) => void) | undefined;
}
