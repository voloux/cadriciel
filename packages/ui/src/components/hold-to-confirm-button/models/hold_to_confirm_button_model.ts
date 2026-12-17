import { InteractionModel } from "@voloux/ui/core";

import type { InteractionState } from "@voloux/ui/core";

export class HoldToConfirmButtonModel extends InteractionModel {
  static #resolveVisualState(
    state: Omit<InteractionState, "visualState">,
  ): InteractionState["visualState"] {
    if (state.disabled) {
      return "disabled";
    }
    if (state.loading) {
      return "loading";
    }
    if (state.invalid) {
      return "invalid";
    }
    if (state.pressed) {
      return "press";
    }
    if (state.focusVisible) {
      return "focus";
    }
    if (state.selected) {
      return "selected";
    }
    if (state.hovered && state.pointerType === "fine") {
      return "hover";
    }
    return "rest";
  }

  syncDisabled(disabled: boolean): void {
    this.syncStateSilent((prev) => {
      const nextPressed = disabled ? false : prev.pressed;
      const nextHovered = disabled ? false : prev.hovered;
      if (
        prev.disabled === disabled &&
        prev.pressed === nextPressed &&
        prev.hovered === nextHovered
      ) {
        return prev;
      }
      const nextBase: Omit<InteractionState, "visualState"> = {
        hovered: nextHovered,
        pressed: nextPressed,
        focused: prev.focused,
        focusVisible: prev.focusVisible,
        selected: prev.selected,
        disabled,
        loading: prev.loading,
        invalid: prev.invalid,
        pointerType: prev.pointerType,
        pressOriginX: prev.pressOriginX,
        pressOriginY: prev.pressOriginY,
        pressCancelledByDrag: prev.pressCancelledByDrag,
        holdProgress: disabled ? 0 : prev.holdProgress,
        holdMilestone: disabled ? 0 : prev.holdMilestone,
        holdConfirmed: prev.holdConfirmed,
      };
      return { ...nextBase, visualState: HoldToConfirmButtonModel.#resolveVisualState(nextBase) };
    });
  }
}
