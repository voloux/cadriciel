import type { BoxPointerEvent } from "./box_pointer_event.js";

export interface MousePressHandlers {
  readonly onPointerMove?: ((event: BoxPointerEvent) => void) | undefined;
  readonly onPointerCancel?: ((event: BoxPointerEvent) => void) | undefined;
  readonly onPointerLeave?: ((event: BoxPointerEvent) => void) | undefined;
}
