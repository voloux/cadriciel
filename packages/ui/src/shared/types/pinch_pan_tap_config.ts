import type { HapticEvent } from "@voloux/ui/motion";

import type { PanLimitConfig } from "./pan_limit_config.js";
import type { PointerPoint } from "./pointer_point.js";

export interface PinchPanTapConfig extends PanLimitConfig {
  readonly minZoom: number;
  readonly maxZoom: number;
  readonly doubleTapWindowMs: number;
  readonly onHaptic: (event: HapticEvent) => void;
  readonly onZoomChange: (nextZoom: number) => void;
  readonly onDoubleTap?:
    | ((clientX: number, clientY: number, anchor?: PointerPoint) => void)
    | undefined;
}
