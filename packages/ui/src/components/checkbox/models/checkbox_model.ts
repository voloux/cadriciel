import { BaseModel } from "@voloux/ui/core";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { CheckboxState } from "../types/checkbox_state.js";

export class CheckboxModel extends BaseModel<CheckboxState> {
  #controlled: boolean;

  constructor(initialChecked = false, controlled = false, indeterminate = false) {
    super({
      checked: initialChecked,
      indeterminate,
      disabled: false,
      hovered: false,
      pressed: false,
      focused: false,
    });
    this.#controlled = controlled;
  }

  syncExternal(options: {
    readonly controlled: boolean;
    readonly checked?: boolean | undefined;
    readonly indeterminate?: boolean | undefined;
    readonly disabled?: boolean | undefined;
  }): void {
    this.#controlled = options.controlled;
    const disabled = options.disabled === true;
    const indeterminate = options.indeterminate === true;
    this.syncStateSilent((prev) => {
      const nextChecked =
        options.controlled && options.checked !== undefined ? options.checked : prev.checked;
      const nextHovered = disabled ? false : prev.hovered;
      const nextPressed = disabled ? false : prev.pressed;
      const nextFocused = disabled ? false : prev.focused;
      if (
        prev.checked === nextChecked &&
        prev.indeterminate === indeterminate &&
        prev.disabled === disabled &&
        prev.hovered === nextHovered &&
        prev.pressed === nextPressed &&
        prev.focused === nextFocused
      ) {
        return prev;
      }
      return {
        checked: nextChecked,
        indeterminate,
        disabled,
        hovered: nextHovered,
        pressed: nextPressed,
        focused: nextFocused,
      };
    });
  }

  toggle(): boolean | null {
    const state = this.getState();
    if (state.disabled) {
      return null;
    }
    const next = state.indeterminate ? true : !state.checked;
    if (!this.#controlled) {
      this.updateState((prev) => (prev.checked === next ? prev : { ...prev, checked: next }));
    }
    return next;
  }

  setHovered(hovered: boolean): void {
    this.updateState((prev) => {
      const next = prev.disabled ? false : hovered;
      return prev.hovered === next ? prev : { ...prev, hovered: next };
    });
  }

  setPressed(pressed: boolean): void {
    this.updateState((prev) => {
      const next = prev.disabled ? false : pressed;
      return prev.pressed === next ? prev : { ...prev, pressed: next };
    });
  }

  setFocused(focused: boolean): void {
    this.updateState((prev) => {
      const next = prev.disabled ? false : focused;
      return prev.focused === next ? prev : { ...prev, focused: next };
    });
  }

  isFilled(): boolean {
    const state = this.getState();
    return state.checked || state.indeterminate;
  }

  deriveSurfaceState(): SurfaceInteractionState {
    const state = this.getState();
    if (state.disabled) {
      return "disabled";
    }
    if (state.pressed) {
      return "press";
    }
    if (state.checked || state.indeterminate) {
      return "selected";
    }
    if (state.hovered) {
      return "hover";
    }
    return "rest";
  }
}
