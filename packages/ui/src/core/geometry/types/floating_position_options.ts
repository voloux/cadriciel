import type { BoundingRect } from "./bounding_rect.js";
import type { FloatingPlacement } from "./floating_placement.js";

export interface FloatingPositionOptions {
  readonly anchor: BoundingRect;
  readonly floating: { readonly width: number; readonly height: number };
  readonly viewport: { readonly width: number; readonly height: number };
  readonly placement?: FloatingPlacement | undefined;
  readonly direction?: "ltr" | "rtl" | undefined;
  readonly offset?: number | undefined;
  readonly padding?: number | undefined;
  readonly flip?: boolean | undefined;
  readonly crossAxisFlip?: boolean | undefined;
  readonly shift?: boolean | undefined;
  readonly arrowPadding?: number | undefined;
}
