import { BaseModel } from "@voloux/ui/core";

import type { SplitButtonState } from "../types/split_button_state.js";

export class SplitButtonModel extends BaseModel<SplitButtonState> {
  constructor(disabled = false, loading = false) {
    super({
      menuOpen: false,
      activeIndex: 0,
      primaryHovered: false,
      primaryPressed: false,
      primaryFocused: false,
      triggerHovered: false,
      triggerPressed: false,
      triggerFocused: false,
      pressedItemId: null,
      focusedItemId: null,
      disabled,
      loading,
    });
  }

  syncExternal(disabled: boolean, loading: boolean): void {
    const blocked = disabled || loading;
    this.syncStateSilent((prev) => {
      const nextPrimaryPressed = blocked ? false : prev.primaryPressed;
      const nextTriggerPressed = blocked ? false : prev.triggerPressed;
      const nextMenuOpen = blocked ? false : prev.menuOpen;
      if (
        prev.disabled === disabled &&
        prev.loading === loading &&
        prev.primaryPressed === nextPrimaryPressed &&
        prev.triggerPressed === nextTriggerPressed &&
        prev.menuOpen === nextMenuOpen
      ) {
        return prev;
      }
      return {
        ...prev,
        disabled,
        loading,
        primaryPressed: nextPrimaryPressed,
        triggerPressed: nextTriggerPressed,
        menuOpen: nextMenuOpen,
      };
    });
  }

  patch(partial: Partial<SplitButtonState>): void {
    const prev = this.getState();
    this.setState({ ...prev, ...partial });
  }
}
