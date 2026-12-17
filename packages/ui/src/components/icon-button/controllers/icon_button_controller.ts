import { InteractionController } from "@voloux/ui/core";

import { IconButtonModel } from "../models/icon_button_model.js";

import type { InteractionOptions } from "@voloux/ui/core";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { ButtonSize } from "../../button/index.js";

export class IconButtonController extends InteractionController {
  static readonly #ICON_SIZE_BY_SIZE: Record<ButtonSize, number> = {
    xs: 14,
    sm: 15,
    md: 16,
    lg: 18,
    xl: 20,
  };

  readonly #iconButtonModel: IconButtonModel;

  constructor(modelOrOptions?: IconButtonModel | InteractionOptions) {
    const model =
      modelOrOptions instanceof IconButtonModel
        ? modelOrOptions
        : new IconButtonModel(modelOrOptions);
    super(model);
    this.#iconButtonModel = model;
  }

  static resolveIconSize(size: ButtonSize): number {
    return IconButtonController.#ICON_SIZE_BY_SIZE[size];
  }

  syncExternal(disabled: boolean, loading: boolean, active: boolean): void {
    this.#iconButtonModel.syncExternal(disabled, loading, active);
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
    if (state.disabled) {
      return "disabled";
    }
    if (state.loading) {
      return "loading";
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
