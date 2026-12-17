import { FormFieldModel } from "@voloux/ui/core";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

export class TextFieldModel extends FormFieldModel<string> {
  static resolveCounterTone(length: number, maxLength: number): "muted" | "warning" | "danger" {
    if (maxLength <= 0) {
      return "muted";
    }
    const ratio = length / maxLength;
    if (ratio >= 1) {
      return "danger";
    }
    if (ratio >= 0.85) {
      return "warning";
    }
    return "muted";
  }

  deriveSurfaceState(): SurfaceInteractionState {
    const state = this.getState();
    if (state.disabled) {
      return "disabled";
    }
    if (state.focused) {
      return "focus";
    }
    if (state.invalid) {
      return "invalid";
    }
    if (state.hovered) {
      return "hover";
    }
    return "rest";
  }

  isFloated(placeholder?: string): boolean {
    const state = this.getState();
    return (
      state.focused ||
      state.value.length > 0 ||
      (placeholder !== undefined && placeholder.length > 0)
    );
  }

  canClear(clearable?: boolean): boolean {
    const state = this.getState();
    return clearable === true && state.value.length > 0 && !state.disabled && !state.readOnly;
  }
}
