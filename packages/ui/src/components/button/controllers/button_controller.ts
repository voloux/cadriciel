import { InteractionController } from "@voloux/ui/core";

import { ButtonModel } from "../models/button_model.js";

import type { InteractionOptions } from "@voloux/ui/core";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

export class ButtonController extends InteractionController {
  readonly #buttonModel: ButtonModel;

  constructor(modelOrOptions?: ButtonModel | InteractionOptions) {
    const model =
      modelOrOptions instanceof ButtonModel ? modelOrOptions : new ButtonModel(modelOrOptions);
    super(model);
    this.#buttonModel = model;
  }

  syncExternal(disabled: boolean, loading: boolean): void {
    this.#buttonModel.syncExternal(disabled, loading);
  }

  canTriggerPress(): boolean {
    const state = this.getState();
    return !state.disabled && !state.loading;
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
    return InteractionController.deriveSurfaceState(
      state.disabled,
      state.loading,
      state.pressed,
      state.focusVisible,
      state.hovered,
    );
  }
}
