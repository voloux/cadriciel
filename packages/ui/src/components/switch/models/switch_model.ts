import { BaseModel } from "@voloux/ui/core";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { SwitchState } from "../types/switch_state.js";

export class SwitchModel extends BaseModel<SwitchState> {
  #controlled: boolean;

  constructor(initialChecked = false, controlled = false) {
    super({
      checked: initialChecked,
      disabled: false,
      loading: false,
      hovered: false,
      pressed: false,
      focused: false,
      dragProgress: null,
    });
    this.#controlled = controlled;
  }

  syncExternal(options: {
    readonly controlled: boolean;
    readonly checked?: boolean | undefined;
    readonly disabled?: boolean | undefined;
    readonly loading?: boolean | undefined;
  }): void {
    this.#controlled = options.controlled;
    const disabled = options.disabled === true;
    const loading = options.loading === true;
    const effectivelyDisabled = disabled || loading;

    this.syncStateSilent((prev) => {
      const nextChecked =
        options.controlled && options.checked !== undefined ? options.checked : prev.checked;
      const nextHovered = effectivelyDisabled ? false : prev.hovered;
      const nextPressed = effectivelyDisabled ? false : prev.pressed;
      const nextFocused = effectivelyDisabled ? false : prev.focused;
      const nextDrag = effectivelyDisabled ? null : prev.dragProgress;
      if (
        prev.checked === nextChecked &&
        prev.disabled === disabled &&
        prev.loading === loading &&
        prev.hovered === nextHovered &&
        prev.pressed === nextPressed &&
        prev.focused === nextFocused &&
        prev.dragProgress === nextDrag
      ) {
        return prev;
      }
      return {
        checked: nextChecked,
        disabled,
        loading,
        hovered: nextHovered,
        pressed: nextPressed,
        focused: nextFocused,
        dragProgress: nextDrag,
      };
    });
  }

  isEffectivelyDisabled(): boolean {
    const state = this.getState();
    return state.disabled || state.loading;
  }

  commitChecked(next: boolean): boolean {
    if (this.isEffectivelyDisabled()) {
      return false;
    }
    if (!this.#controlled) {
      this.updateState((prev) => (prev.checked === next ? prev : { ...prev, checked: next }));
    }
    return true;
  }

  setHovered(hovered: boolean): void {
    this.updateState((prev) => {
      const next = prev.disabled || prev.loading ? false : hovered;
      return prev.hovered === next ? prev : { ...prev, hovered: next };
    });
  }

  setPressed(pressed: boolean): void {
    this.updateState((prev) => {
      const next = prev.disabled || prev.loading ? false : pressed;
      return prev.pressed === next ? prev : { ...prev, pressed: next };
    });
  }

  setFocused(focused: boolean): void {
    this.updateState((prev) => {
      const next = prev.disabled || prev.loading ? false : focused;
      return prev.focused === next ? prev : { ...prev, focused: next };
    });
  }

  setDragProgress(dragProgress: number | null): void {
    this.updateState((prev) =>
      prev.dragProgress === dragProgress ? prev : { ...prev, dragProgress },
    );
  }

  deriveSurfaceState(): SurfaceInteractionState {
    const state = this.getState();
    if (state.disabled) {
      return "disabled";
    }
    if (state.loading) {
      return "loading";
    }
    if (state.pressed) {
      return "press";
    }
    if (state.checked) {
      return "selected";
    }
    if (state.hovered) {
      return "hover";
    }
    return "rest";
  }
}
