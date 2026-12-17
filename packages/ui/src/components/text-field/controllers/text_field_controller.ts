import { FormFieldController } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { TextFieldModel } from "../models/text_field_model.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { TextFieldSyncOptions } from "../types/text_field_sync_options.js";

export class TextFieldController extends FormFieldController<string, TextFieldModel> {
  #onClear: (() => void) | undefined;
  #onFocus: (() => void) | undefined;
  #onBlur: (() => void) | undefined;

  constructor(initialValueOrModel?: string | TextFieldModel, controlled = false) {
    super(
      initialValueOrModel instanceof TextFieldModel
        ? initialValueOrModel
        : new TextFieldModel(initialValueOrModel ?? "", controlled),
    );
  }

  static resolveCounterToneColor(
    length: number,
    maxLength: number,
    mutedColor: string,
    warningColor: string,
    dangerColor: string,
  ): string {
    const tone = TextFieldModel.resolveCounterTone(length, maxLength);
    if (tone === "danger") {
      return dangerColor;
    }
    if (tone === "warning") {
      return warningColor;
    }
    return mutedColor;
  }

  syncTextFieldOptions(options: TextFieldSyncOptions): void {
    this.#onClear = options.onClear;
    this.#onFocus = options.onFocus;
    this.#onBlur = options.onBlur;
    this.syncOptions(options);
  }

  override handleFocus(): void {
    super.handleFocus();
    this.#onFocus?.();
  }

  override handleBlur(): void {
    super.handleBlur();
    this.#onBlur?.();
  }

  handleClear(inputNode: unknown): void {
    const state = this.getState();
    if (state.disabled || state.readOnly) {
      return;
    }
    this.clear("");
    this.#onClear?.();
    // The clear button unmounts once the value is empty; without this, keyboard focus
    // would fall back to <body>.
    DomInteractionController.focusDomElement(inputNode);
  }

  deriveSurfaceState(): SurfaceInteractionState {
    return this.model.deriveSurfaceState();
  }

  isFloated(placeholder?: string): boolean {
    return this.model.isFloated(placeholder);
  }

  canClear(clearable?: boolean): boolean {
    return this.model.canClear(clearable);
  }
}
