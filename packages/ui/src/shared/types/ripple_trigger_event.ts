import type { RippleBoundingRect } from "./ripple_bounding_rect.js";

export interface RippleTriggerEvent {
  readonly clientX?: number | undefined;
  readonly clientY?: number | undefined;
  readonly currentTarget?:
    | { readonly getBoundingClientRect?: () => RippleBoundingRect }
    | undefined;
}
