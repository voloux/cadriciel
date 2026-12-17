import { InteractionModel } from "@voloux/ui/core";

import type { InteractionState } from "@voloux/ui/core";

export class ButtonModel extends InteractionModel {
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

  syncExternal(disabled: boolean, loading: boolean): void {
    this.syncStateSilent((prev) => {
      const nextPressed = disabled || loading ? false : prev.pressed;
      const nextHovered = disabled ? false : prev.hovered;
      const nextHoldProgress = disabled ? 0 : prev.holdProgress;
      const nextHoldMilestone = disabled ? 0 : prev.holdMilestone;
      if (
        prev.disabled === disabled &&
        prev.loading === loading &&
        prev.pressed === nextPressed &&
        prev.hovered === nextHovered &&
        prev.holdProgress === nextHoldProgress &&
        prev.holdMilestone === nextHoldMilestone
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
        loading,
        invalid: prev.invalid,
        pointerType: prev.pointerType,
        pressOriginX: prev.pressOriginX,
        pressOriginY: prev.pressOriginY,
        pressCancelledByDrag: prev.pressCancelledByDrag,
        holdProgress: nextHoldProgress,
        holdMilestone: nextHoldMilestone,
        holdConfirmed: prev.holdConfirmed,
      };
      return { ...nextBase, visualState: ButtonModel.#resolveVisualState(nextBase) };
    });
  }
}
