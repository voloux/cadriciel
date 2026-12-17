import { FormFieldController } from "@voloux/ui/core";

import { TextAreaModel } from "../models/text_area_model.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { TextAreaSyncOptions } from "../types/text_area_sync_options.js";

export class TextAreaController extends FormFieldController<string, TextAreaModel> {
  #onSubmitShortcut: ((value: string) => void) | undefined;
  #onFocus: (() => void) | undefined;
  #onBlur: (() => void) | undefined;

  constructor(initialValueOrModel?: string | TextAreaModel, controlled = false) {
    super(
      initialValueOrModel instanceof TextAreaModel
        ? initialValueOrModel
        : new TextAreaModel(initialValueOrModel ?? "", controlled),
    );
  }

  static resolveCounterColor(
    length: number,
    maxLength: number | undefined,
    mutedColor: string,
    warningColor: string,
    dangerColor: string,
  ): string {
    const tone = TextAreaModel.resolveCounterTone(length, maxLength);
    if (tone === "danger") {
      return dangerColor;
    }
    if (tone === "warning") {
      return warningColor;
    }
    return mutedColor;
  }

  static computeRows(value: string, baseRows: number, maxRows: number, autoGrow: boolean): number {
    return TextAreaModel.computeRows(value, baseRows, maxRows, autoGrow);
  }

  static formatCounterLabel(
    value: string,
    countMode: "characters" | "words" | "both",
    maxLength?: number,
  ): string {
    return TextAreaModel.formatCounterLabel(value, countMode, maxLength);
  }

  syncTextAreaOptions(options: TextAreaSyncOptions): void {
    this.#onSubmitShortcut = options.onSubmitShortcut;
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

  handleKeyDown(event: {
    readonly key: string;
    readonly metaKey: boolean;
    readonly ctrlKey: boolean;
    readonly preventDefault: () => void;
  }): boolean {
    const state = this.getState();
    if (state.disabled || state.readOnly) {
      return false;
    }
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      if (this.#onSubmitShortcut !== undefined) {
        event.preventDefault();
        this.#onSubmitShortcut(state.value);
        return true;
      }
    }
    return false;
  }

  deriveSurfaceState(): SurfaceInteractionState {
    return this.model.deriveSurfaceState();
  }
}
