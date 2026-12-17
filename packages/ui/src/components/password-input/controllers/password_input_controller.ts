import { BaseController } from "@voloux/ui/core";

import { PasswordInputModel } from "../models/password_input_model.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { PasswordInputState } from "../types/password_input_state.js";
import type { PasswordInputSyncOptions } from "../types/password_input_sync_options.js";
import type { PasswordStrengthResult } from "../types/password_strength_result.js";

export class PasswordInputController extends BaseController<
  PasswordInputState,
  PasswordInputModel
> {
  static readonly STRENGTH_SEGMENTS = PasswordInputModel.STRENGTH_SEGMENTS;

  #onChange: ((value: string) => void) | undefined;
  #onFocus: (() => void) | undefined;
  #onBlur: (() => void) | undefined;

  constructor(initialValueOrModel?: string | PasswordInputModel, controlled = false) {
    super(
      initialValueOrModel instanceof PasswordInputModel
        ? initialValueOrModel
        : new PasswordInputModel(initialValueOrModel ?? "", controlled),
    );
  }

  syncOptions(options: PasswordInputSyncOptions): void {
    this.#onChange = options.onChange;
    this.#onFocus = options.onFocus;
    this.#onBlur = options.onBlur;
    this.model.syncExternal(options);
  }

  handleChangeText(nextValue: string): void {
    this.model.setValue(nextValue);
    this.#onChange?.(nextValue);
  }

  handleKeyDown(event: {
    readonly key: string;
    readonly getModifierState?: ((key: string) => boolean) | undefined;
  }): void {
    if (typeof event.getModifierState === "function") {
      this.model.setDetectedCapsLock(event.getModifierState("CapsLock"));
    }
  }

  handleToggleReveal(): void {
    this.model.toggleRevealed();
  }

  handleFocus(): void {
    this.model.setFocused(true);
    this.#onFocus?.();
  }

  handleBlur(): void {
    this.model.setFocused(false);
    this.#onBlur?.();
  }

  handleHoverIn(): void {
    if (!this.getState().disabled) {
      this.model.setHovered(true);
    }
  }

  handleHoverOut(): void {
    this.model.setHovered(false);
  }

  deriveSurfaceState(): SurfaceInteractionState {
    return this.model.deriveSurfaceState();
  }

  getStrength(): PasswordStrengthResult {
    return this.model.getStrength();
  }
}
