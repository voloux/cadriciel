import { BaseModel } from "@voloux/ui/core";

import type { BannerControlId } from "../types/banner_control_id.js";
import type { BannerState } from "../types/banner_state.js";

export class BannerModel extends BaseModel<BannerState> {
  constructor() {
    super({ dismissed: false, pressedBtn: null, hoveredBtn: null, focusedBtn: null });
  }

  dismiss(): boolean {
    const state = this.getState();
    if (state.dismissed) {
      return false;
    }
    this.setState({ ...state, dismissed: true });
    return true;
  }

  setPressedBtn(pressedBtn: BannerControlId | null): void {
    const state = this.getState();
    if (state.pressedBtn !== pressedBtn) {
      this.setState({ ...state, pressedBtn });
    }
  }

  setHoveredBtn(hoveredBtn: BannerControlId | null): void {
    const state = this.getState();
    if (state.hoveredBtn !== hoveredBtn) {
      this.setState({ ...state, hoveredBtn });
    }
  }

  setFocusedBtn(focusedBtn: BannerControlId | null): void {
    const state = this.getState();
    if (state.focusedBtn !== focusedBtn) {
      this.setState({ ...state, focusedBtn });
    }
  }
}
