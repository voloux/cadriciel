import { InteractionModel } from "@voloux/ui/core";

import type { InteractionState } from "@voloux/ui/core";

export class CardModel extends InteractionModel {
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
    if (state.hovered && state.pointerType === "fine") {
      return "hover";
    }
    if (state.selected) {
      return "selected";
    }
    return "rest";
  }

  syncExternal(disabled: boolean, selected: boolean): void {
    this.syncStateSilent((prev) => {
      const nextPressed = disabled ? false : prev.pressed;
      const nextHovered = disabled ? false : prev.hovered;
      if (
        prev.disabled === disabled &&
        prev.selected === selected &&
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
        selected,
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
      return { ...nextBase, visualState: CardModel.#resolveVisualState(nextBase) };
    });
  }
}
