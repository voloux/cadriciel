import { BaseController } from "@voloux/ui/core";

import { BannerModel } from "../models/banner_model.js";

import type { BootstrapIconName } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { BannerControlId } from "../types/banner_control_id.js";
import type { BannerState } from "../types/banner_state.js";

export class BannerController extends BaseController<BannerState, BannerModel> {
  constructor(model?: BannerModel) {
    super(model ?? new BannerModel());
  }

  static resolveBannerIcon(tone: SemanticTone): BootstrapIconName {
    if (tone === "success") {
      return "check-circle";
    }
    if (tone === "warning") {
      return "exclamation-triangle";
    }
    if (tone === "danger") {
      return "exclamation-circle";
    }
    return "info-circle";
  }

  /** Returns `false` if it is dismissed already, but can still be pressed while it folds away. */
  dismiss(): boolean {
    return this.model.dismiss();
  }

  handlePressIn(control: BannerControlId): void {
    this.model.setPressedBtn(control);
  }

  handlePressOut(control: BannerControlId): void {
    if (this.getState().pressedBtn === control) {
      this.model.setPressedBtn(null);
    }
  }

  handleHoverIn(control: BannerControlId): void {
    this.model.setHoveredBtn(control);
  }

  handleHoverOut(control: BannerControlId): void {
    if (this.getState().hoveredBtn === control) {
      this.model.setHoveredBtn(null);
    }
  }

  handleFocus(control: BannerControlId, focusVisible: boolean): void {
    this.model.setFocusedBtn(focusVisible ? control : null);
  }

  handleBlur(control: BannerControlId): void {
    if (this.getState().focusedBtn === control) {
      this.model.setFocusedBtn(null);
    }
  }
}
