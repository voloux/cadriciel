import type { MagneticBoundingRect } from "./magnetic_bounding_rect.js";

export interface MagneticPointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly currentTarget?:
    | { readonly getBoundingClientRect?: () => MagneticBoundingRect }
    | undefined;
}
