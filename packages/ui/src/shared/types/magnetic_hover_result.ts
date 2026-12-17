import type { MagneticPointerEvent } from "./magnetic_pointer_event.js";

export interface MagneticHoverResult {
  readonly offsetX: number;
  readonly offsetY: number;
  readonly onPointerMove: (event: MagneticPointerEvent) => void;
  readonly onPointerLeave: () => void;
}
