import type { BoundingRect } from "@voloux/ui/core";

import type { LightboxSlideDirection } from "./lightbox_slide_direction.js";

export interface LightboxState {
  readonly open: boolean;
  readonly activeIndex: number;
  readonly prevIndex: number;
  readonly slideDirection: LightboxSlideDirection;
  readonly zoom: number;
  readonly panX: number;
  readonly panY: number;
  /** The place of the area between the toolbar and the caption, once it is measured. */
  readonly viewport: BoundingRect | null;
  /** The place of the picture at 100%, once it is measured. */
  readonly picture: BoundingRect | null;
}
