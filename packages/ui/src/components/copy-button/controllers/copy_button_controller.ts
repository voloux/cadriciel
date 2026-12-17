import { InteractionController } from "@voloux/ui/core";

import { CopyButtonModel } from "../models/copy_button_model.js";

import type { InteractionOptions } from "@voloux/ui/core";
import type { BootstrapIconName } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";
import type { SemanticTone } from "@voloux/ui/tokens";

export class CopyButtonController extends InteractionController {
  static readonly DEFAULT_COOLDOWN_MS = 1800;

  readonly #copyModel: CopyButtonModel;
  #cooldownMs = CopyButtonController.DEFAULT_COOLDOWN_MS;
  #errorTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(modelOrOptions?: CopyButtonModel | InteractionOptions) {
    const model =
      modelOrOptions instanceof CopyButtonModel
        ? modelOrOptions
        : new CopyButtonModel(modelOrOptions);
    super(model);
    this.#copyModel = model;
  }

  syncExternal(disabled: boolean, cooldownMs: number): void {
    this.#cooldownMs = cooldownMs;
    this.#copyModel.syncDisabled(disabled);
  }

  canTriggerCopy(): boolean {
    return !this.getState().disabled;
  }

  markCopySuccess(): void {
    this.#clearErrorTimer();
    this.#copyModel.setCopyFailed(false);
  }

  markCopyFailure(): void {
    this.#copyModel.setCopyFailed(true);
    this.#clearErrorTimer();
    this.#errorTimer = setTimeout(() => {
      this.#errorTimer = null;
      this.#copyModel.setCopyFailed(false);
    }, this.#cooldownMs);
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
    if (state.invalid) {
      return "invalid";
    }
    return InteractionController.deriveSurfaceState(
      false,
      false,
      state.pressed,
      state.focusVisible,
      state.hovered,
    );
  }

  resolveTone(baseTone: SemanticTone, copied: boolean): SemanticTone {
    if (copied) {
      return "success";
    }
    if (this.getState().invalid) {
      return "danger";
    }
    return baseTone;
  }

  resolveIconName(copied: boolean): BootstrapIconName {
    if (copied) {
      return "check-lg";
    }
    if (this.getState().invalid) {
      return "exclamation-circle";
    }
    return "copy";
  }

  resolveDisplayLabel(
    label: string | undefined,
    copied: boolean,
    copiedLabel: string | undefined,
    errorLabel: string | undefined,
  ): string | undefined {
    if (label === undefined) {
      return undefined;
    }
    if (copied) {
      return copiedLabel ?? "Copied";
    }
    if (this.getState().invalid) {
      return errorLabel ?? "Copy failed";
    }
    return label;
  }

  resolveIconOnlyLabel(displayLabel: string | undefined, copied: boolean): string | undefined {
    if (displayLabel !== undefined) {
      return undefined;
    }
    return copied ? "Copied to clipboard" : "Copy to clipboard";
  }

  resolveLiveAnnouncement(copied: boolean): string {
    if (copied) {
      return "Copied to clipboard";
    }
    if (this.getState().invalid) {
      return "Failed to copy to clipboard";
    }
    return "";
  }

  protected override onUnmount(): void {
    this.#clearErrorTimer();
  }

  #clearErrorTimer(): void {
    if (this.#errorTimer !== null) {
      clearTimeout(this.#errorTimer);
      this.#errorTimer = null;
    }
  }
}
