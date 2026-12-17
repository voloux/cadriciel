import { InteractionController } from "@voloux/ui/core";

import { ToggleButtonModel } from "../models/toggle_button_model.js";

import type { InteractionOptions } from "@voloux/ui/core";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

export class ToggleButtonController extends InteractionController {
  readonly #toggleModel: ToggleButtonModel;

  constructor(modelOrOptions?: ToggleButtonModel | InteractionOptions) {
    const model =
      modelOrOptions instanceof ToggleButtonModel
        ? modelOrOptions
        : new ToggleButtonModel(modelOrOptions);
    super(model);
    this.#toggleModel = model;
  }

  syncExternal(disabled: boolean, controlledPressed: boolean | undefined): void {
    this.#toggleModel.syncExternal(disabled, controlledPressed);
  }

  toggle(controlled: boolean): boolean | null {
    const state = this.getState();
    if (state.disabled) {
      return null;
    }
    if (controlled) {
      return !state.selected;
    }
    return this.#toggleModel.toggleUncontrolled();
  }

  handlePressIn(): void {
    this.send({ type: "POINTER_DOWN", pointerType: "fine" });
  }

  handlePressOut(): void {
    this.send({ type: "POINTER_UP" });
  }

  handleHoverIn(): void {
    this.send({ type: "POINTER_ENTER", pointerType: "fine" });
  }

  handleHoverOut(): void {
    this.send({ type: "POINTER_LEAVE" });
    this.send({ type: "POINTER_UP" });
  }

  handleFocus(focusVisible: boolean): void {
    this.send({ type: "FOCUS", visible: focusVisible });
  }

  handleBlur(): void {
    this.send({ type: "BLUR" });
    this.send({ type: "POINTER_UP" });
  }

  resolveSurfaceState(): SurfaceInteractionState {
    const state = this.getState();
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
    if (state.hovered) {
      return "hover";
    }
    return "rest";
  }
}
