import { BaseController, InteractionController } from "@voloux/ui/core";

import { ButtonGroupModel } from "../models/button_group_model.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { ButtonGroupState } from "../types/button_group_state.js";

export class ButtonGroupController extends BaseController<ButtonGroupState, ButtonGroupModel> {
  constructor(modelOrDisabled?: ButtonGroupModel | boolean) {
    super(
      modelOrDisabled instanceof ButtonGroupModel
        ? modelOrDisabled
        : new ButtonGroupModel(modelOrDisabled === true),
    );
  }

  syncDisabled(disabled: boolean): void {
    this.model.syncDisabled(disabled);
  }

  handlePointerEnter(): void {
    this.model.setHovered(true);
  }

  handlePointerLeave(): void {
    this.model.setHovered(false);
  }

  handleFocus(): void {
    this.model.setFocused(true);
  }

  handleBlur(): void {
    this.model.setFocused(false);
  }

  reportSelectedElement(element: unknown, selected: boolean): void {
    this.model.reportSelectedElement(element, selected);
  }

  isElevated(attached: boolean): boolean {
    const state = this.getState();
    return attached && !state.disabled && (state.hovered || state.focused);
  }

  resolveSurfaceState(): SurfaceInteractionState {
    const state = this.getState();
    return InteractionController.deriveSurfaceState(
      state.disabled,
      false,
      false,
      state.focused,
      state.hovered,
    );
  }
}
