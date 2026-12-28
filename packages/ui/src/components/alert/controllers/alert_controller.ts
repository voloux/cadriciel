import { BaseController } from "@voloux/ui/core";

import { AlertModel } from "../models/alert_model.js";

import type { BootstrapIconName } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { AlertState } from "../types/alert_state.js";

export class AlertController extends BaseController<AlertState, AlertModel> {
  constructor(modelOrDefaultDetailsOpen?: AlertModel | boolean) {
    super(
      modelOrDefaultDetailsOpen instanceof AlertModel
        ? modelOrDefaultDetailsOpen
        : new AlertModel(modelOrDefaultDetailsOpen === true),
    );
  }

  static resolveAlertIcon(tone: SemanticTone): BootstrapIconName {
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

  static resolveRole(tone: SemanticTone, explicitRole?: "alert" | "status"): "alert" | "status" {
    return explicitRole ?? (tone === "danger" ? "alert" : "status");
  }

  toggleDetails(): void {
    this.model.toggleDetails();
  }

  /** Returns `false` if it is dismissed already, but can still be pressed while it folds away. */
  dismiss(): boolean {
    return this.model.dismiss();
  }

  handleDismissHoverIn(): void {
    this.model.setDismissHovered(true);
  }

  handleDismissHoverOut(): void {
    this.model.setDismissHovered(false);
  }

  handleDismissFocus(focusVisible: boolean): void {
    this.model.setDismissFocused(focusVisible);
  }

  handleDismissBlur(): void {
    this.model.setDismissFocused(false);
  }

  handleDetailsFocus(focusVisible: boolean): void {
    this.model.setDetailsFocused(focusVisible);
  }

  handleDetailsBlur(): void {
    this.model.setDetailsFocused(false);
  }
}
