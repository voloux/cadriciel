import type { LightboxSlideDirection } from "./lightbox_slide_direction.js";

export interface LightboxState {
  readonly open: boolean;
  readonly activeIndex: number;
  readonly prevIndex: number;
  readonly slideDirection: LightboxSlideDirection;
  readonly zoom: number;
  readonly panX: number;
  readonly panY: number;
}
