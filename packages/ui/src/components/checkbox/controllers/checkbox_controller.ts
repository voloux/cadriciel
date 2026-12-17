import { BaseController } from "@voloux/ui/core";

import { CheckboxModel } from "../models/checkbox_model.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { CheckboxState } from "../types/checkbox_state.js";
import type { CheckboxSyncOptions } from "../types/checkbox_sync_options.js";

export class CheckboxController extends BaseController<CheckboxState, CheckboxModel> {
  #onCheckedChange: ((checked: boolean) => void) | undefined;

  constructor(initialCheckedOrModel?: boolean | CheckboxModel, controlled = false) {
    super(
      initialCheckedOrModel instanceof CheckboxModel
        ? initialCheckedOrModel
        : new CheckboxModel(initialCheckedOrModel ?? false, controlled),
    );
  }

  syncOptions(options: CheckboxSyncOptions): void {
    this.#onCheckedChange = options.onCheckedChange;
    this.model.syncExternal(options);
  }

  handlePress(onSelectionFeedback?: () => void): boolean | null {
    const next = this.model.toggle();
    if (next === null) {
      return null;
    }
    onSelectionFeedback?.();
    this.#onCheckedChange?.(next);
    return next;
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

  isFilled(): boolean {
    return this.model.isFilled();
  }

  deriveSurfaceState(): SurfaceInteractionState {
    return this.model.deriveSurfaceState();
  }
}
