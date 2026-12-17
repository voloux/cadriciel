import { BaseModel } from "@voloux/ui/core";

import type { FloatingActionButtonState } from "../types/floating_action_button_state.js";

export class FloatingActionButtonModel extends BaseModel<FloatingActionButtonState> {
  constructor(disabled = false) {
    super({ dialOpen: false, pressed: false, hovered: false, focused: false, disabled });
  }

  syncDisabled(disabled: boolean): void {
    this.syncStateSilent((prev) => {
      const nextPressed = disabled ? false : prev.pressed;
      const nextHovered = disabled ? false : prev.hovered;
      const nextDialOpen = disabled ? false : prev.dialOpen;
      if (
        prev.disabled === disabled &&
        prev.pressed === nextPressed &&
        prev.hovered === nextHovered &&
        prev.dialOpen === nextDialOpen
      ) {
        return prev;
      }
      return {
        ...prev,
        disabled,
        pressed: nextPressed,
        hovered: nextHovered,
        dialOpen: nextDialOpen,
      };
    });
  }

  setDialOpen(dialOpen: boolean): void {
    const state = this.getState();
    const nextDialOpen = state.disabled ? false : dialOpen;
    if (state.dialOpen !== nextDialOpen) {
      this.setState({ ...state, dialOpen: nextDialOpen });
    }
  }

  toggleDial(): void {
    const state = this.getState();
    if (state.disabled) {
      return;
    }
    this.setState({ ...state, dialOpen: !state.dialOpen });
  }

  setPressed(pressed: boolean): void {
    const state = this.getState();
    const nextPressed = state.disabled ? false : pressed;
    if (state.pressed !== nextPressed) {
      this.setState({ ...state, pressed: nextPressed });
    }
  }

  setHovered(hovered: boolean): void {
    const state = this.getState();
    const nextHovered = state.disabled ? false : hovered;
    if (state.hovered !== nextHovered) {
      this.setState({ ...state, hovered: nextHovered });
    }
  }

  setFocused(focused: boolean): void {
    const state = this.getState();
    if (state.focused !== focused) {
      this.setState({ ...state, focused });
    }
  }
}
