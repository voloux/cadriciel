import { BaseController } from "@voloux/ui/core";

import { ChipModel } from "../models/chip_model.js";

import type { ChipState } from "../types/chip_state.js";

export class ChipController extends BaseController<ChipState, ChipModel> {
  constructor(modelOrDisabled?: ChipModel | boolean) {
    super(
      modelOrDisabled instanceof ChipModel
        ? modelOrDisabled
        : new ChipModel(modelOrDisabled === true),
    );
  }

  static shouldRemoveOnKey(key: string): boolean {
    return key === "Delete" || key === "Backspace";
  }

  syncDisabled(disabled: boolean): void {
    this.model.syncDisabled(disabled);
  }

  handleHoverIn(): void {
    if (!this.getState().disabled) {
      this.model.patch({ hovered: true });
    }
  }

  handleHoverOut(): void {
    this.model.patch({ hovered: false, pressed: false });
  }

  handlePressIn(): void {
    if (!this.getState().disabled) {
      this.model.patch({ pressed: true });
    }
  }

  handlePressOut(): void {
    this.model.patch({ pressed: false });
  }

  handleFocus(focusVisible: boolean): void {
    if (!this.getState().disabled) {
      this.model.patch({ focused: focusVisible });
    }
  }

  handleBlur(): void {
    this.model.patch({ focused: false });
  }

  handleRemoveHoverIn(): void {
    if (!this.getState().disabled) {
      this.model.patch({ removeHovered: true });
    }
  }

  handleRemoveHoverOut(): void {
    this.model.patch({ removeHovered: false });
  }

  handleRemoveFocus(focusVisible: boolean): void {
    if (!this.getState().disabled) {
      this.model.patch({ removeFocused: focusVisible });
    }
  }

  handleRemoveBlur(): void {
    this.model.patch({ removeFocused: false });
  }

  resolveSurfaceState(): "disabled" | "hover" | "press" | "rest" {
    const state = this.getState();
    if (state.disabled) {
      return "disabled";
    }
    if (state.pressed) {
      return "press";
    }
    if (state.hovered) {
      return "hover";
    }
    return "rest";
  }
}
