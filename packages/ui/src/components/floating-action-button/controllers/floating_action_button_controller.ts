import { BaseController, InteractionController } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { FloatingActionButtonModel } from "../models/floating_action_button_model.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { FloatingActionButtonState } from "../types/floating_action_button_state.js";

export class FloatingActionButtonController extends BaseController<
  FloatingActionButtonState,
  FloatingActionButtonModel
> {
  static readonly FAB_SIZE_PX = 56;
  static readonly FAB_ACTION_SIZE_PX = 44;

  constructor(modelOrDisabled?: FloatingActionButtonModel | boolean) {
    super(
      modelOrDisabled instanceof FloatingActionButtonModel
        ? modelOrDisabled
        : new FloatingActionButtonModel(modelOrDisabled === true),
    );
  }

  syncDisabled(disabled: boolean): void {
    this.model.syncDisabled(disabled);
  }

  toggleDial(): void {
    this.model.toggleDial();
  }

  closeDial(focusNode?: unknown): void {
    this.model.setDialOpen(false);
    if (focusNode !== undefined) {
      DomInteractionController.focusDomElement(focusNode);
    }
  }

  handlePressIn(): void {
    this.model.setPressed(true);
  }

  handlePressOut(): void {
    this.model.setPressed(false);
  }

  handleHoverIn(): void {
    this.model.setHovered(true);
  }

  handleHoverOut(): void {
    this.model.setHovered(false);
    this.model.setPressed(false);
  }

  handleFocus(focusVisible: boolean): void {
    this.model.setFocused(focusVisible);
  }

  handleBlur(): void {
    this.model.setFocused(false);
    this.model.setPressed(false);
  }

  resolveSurfaceState(): SurfaceInteractionState {
    const state = this.getState();
    return InteractionController.deriveSurfaceState(
      state.disabled,
      false,
      state.pressed,
      state.focused,
      state.hovered,
    );
  }
}
