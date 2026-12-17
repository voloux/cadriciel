import { InteractionModel } from "@voloux/ui/core";

import type { InteractionState } from "@voloux/ui/core";

export class ToggleButtonModel extends InteractionModel {
  static #resolveVisualState(
    state: Omit<InteractionState, "visualState">,
  ): InteractionState["visualState"] {
    if (state.disabled) {
      return "disabled";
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

  syncExternal(disabled: boolean, controlledPressed: boolean | undefined): void {
    this.syncStateSilent((prev) => {
      const nextSelected = controlledPressed ?? prev.selected;
      const nextPressed = disabled ? false : prev.pressed;
      const nextHovered = disabled ? false : prev.hovered;
      if (
        prev.disabled === disabled &&
        prev.selected === nextSelected &&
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
        selected: nextSelected,
        disabled,
        loading: prev.loading,
        invalid: prev.invalid,
        pointerType: prev.pointerType,
        pressOriginX: prev.pressOriginX,
        pressOriginY: prev.pressOriginY,
        pressCancelledByDrag: prev.pressCancelledByDrag,
        holdProgress: prev.holdProgress,
        holdMilestone: prev.holdMilestone,
        holdConfirmed: prev.holdConfirmed,
      };
      return { ...nextBase, visualState: ToggleButtonModel.#resolveVisualState(nextBase) };
    });
  }

  toggleUncontrolled(): boolean {
    const next = !this.getState().selected;
    this.send({ type: "SET_SELECTED", value: next });
    return next;
  }
}
