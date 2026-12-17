import type { BannerControlId } from "./banner_control_id.js";

export interface BannerState {
  readonly dismissed: boolean;
  readonly pressedBtn: BannerControlId | null;
  readonly hoveredBtn: BannerControlId | null;
  readonly focusedBtn: BannerControlId | null;
}
