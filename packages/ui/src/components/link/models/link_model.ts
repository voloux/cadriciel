import { InteractionModel } from "@voloux/ui/core";

import type { InteractionState } from "@voloux/ui/core";

export class LinkModel extends InteractionModel {
  static #resolveVisualState(
    state: Omit<InteractionState, "visualState">,
  ): InteractionState["visualState"] {
    if (state.disabled) {
      return "disabled";
    }
    if (state.focusVisible) {
      return "focus";
    }
    if (state.hovered && state.pointerType === "fine") {
      return "hover";
    }
    return "rest";
  }

  syncDisabled(disabled: boolean): void {
    this.syncStateSilent((prev) => {
      const nextHovered = disabled ? false : prev.hovered;
      if (prev.disabled === disabled && prev.hovered === nextHovered) {
        return prev;
      }
      const nextBase: Omit<InteractionState, "visualState"> = {
        hovered: nextHovered,
        pressed: prev.pressed,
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
        holdProgress: prev.holdProgress,
        holdMilestone: prev.holdMilestone,
        holdConfirmed: prev.holdConfirmed,
      };
      return { ...nextBase, visualState: LinkModel.#resolveVisualState(nextBase) };
    });
  }
}
