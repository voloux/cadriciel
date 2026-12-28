import { BaseModel } from "@voloux/ui/core";

import type { AlertState } from "../types/alert_state.js";

export class AlertModel extends BaseModel<AlertState> {
  constructor(defaultDetailsOpen = false) {
    super({
      detailsOpen: defaultDetailsOpen,
      dismissed: false,
      dismissHovered: false,
      dismissFocused: false,
      detailsFocused: false,
    });
  }

  toggleDetails(): void {
    const state = this.getState();
    this.setState({ ...state, detailsOpen: !state.detailsOpen });
  }

  dismiss(): boolean {
    const state = this.getState();
    if (state.dismissed) {
      return false;
    }
    this.setState({ ...state, dismissed: true });
    return true;
  }

  setDismissHovered(dismissHovered: boolean): void {
    const state = this.getState();
    if (state.dismissHovered !== dismissHovered) {
      this.setState({ ...state, dismissHovered });
    }
  }

  setDismissFocused(dismissFocused: boolean): void {
    const state = this.getState();
    if (state.dismissFocused !== dismissFocused) {
      this.setState({ ...state, dismissFocused });
    }
  }

  setDetailsFocused(detailsFocused: boolean): void {
    const state = this.getState();
    if (state.detailsFocused !== detailsFocused) {
      this.setState({ ...state, detailsFocused });
    }
  }
}
