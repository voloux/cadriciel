import { BaseController, LocaleNumberParser } from "@voloux/ui/core";

import { PinPadModel } from "../models/pin_pad_model.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { PinDotSlot } from "../types/pin_dot_slot.js";
import type { PinPadState } from "../types/pin_pad_state.js";
import type { PinPadSyncOptions } from "../types/pin_pad_sync_options.js";

export class PinPadController extends BaseController<PinPadState, PinPadModel> {
  #onChange: ((value: string) => void) | undefined;
  #onComplete: ((value: string) => void) | undefined;
  #onBiometric: (() => void) | undefined;

  constructor(initialValueOrModel?: string | PinPadModel, length = 4, controlled = false) {
    super(
      initialValueOrModel instanceof PinPadModel
        ? initialValueOrModel
        : new PinPadModel(initialValueOrModel ?? "", length, controlled),
    );
  }

  static buildDotSlots(length: number): readonly PinDotSlot[] {
    return PinPadModel.buildDotSlots(length);
  }

  static isPasteTargetLike(
    value: unknown,
  ): value is {
    readonly addEventListener: (type: string, listener: (event: unknown) => void) => void;
    readonly removeEventListener: (type: string, listener: (event: unknown) => void) => void;
  } {
    return (
      typeof value === "object" &&
      value !== null &&
      "addEventListener" in value &&
      typeof value.addEventListener === "function" &&
      "removeEventListener" in value &&
      typeof value.removeEventListener === "function"
    );
  }

  static extractPastedText(event: unknown): string {
    if (typeof event !== "object" || event === null || !("clipboardData" in event)) {
      return "";
    }
    const clipboard: unknown = Reflect.get(event, "clipboardData");
    if (typeof clipboard !== "object" || clipboard === null) {
      return "";
    }
    const getDataFn: unknown = Reflect.get(clipboard, "getData");
    if (typeof getDataFn !== "function") {
      return "";
    }
    const text: unknown = Reflect.apply(getDataFn, clipboard, ["text"]);
    return typeof text === "string" ? text : "";
  }

  syncOptions(options: PinPadSyncOptions): void {
    this.#onChange = options.onChange;
    this.#onComplete = options.onComplete;
    this.#onBiometric = options.onBiometric;
    this.model.syncExternal(options);
  }

  commitValue(nextValue: string): boolean {
    const state = this.getState();
    this.model.setValue(nextValue);
    this.#onChange?.(nextValue);
    if (nextValue.length === state.length) {
      this.#onComplete?.(nextValue);
      return true;
    }
    return false;
  }

  handleDigitPress(digit: string): "none" | "step" | "complete" {
    const state = this.getState();
    if (state.disabled || state.value.length >= state.length) {
      return "none";
    }
    const completed = this.commitValue(`${state.value}${digit}`);
    return completed ? "complete" : "step";
  }

  handleBackspace(): boolean {
    const state = this.getState();
    if (state.disabled || state.value.length === 0) {
      return false;
    }
    this.commitValue(state.value.slice(0, -1));
    return true;
  }

  handleClearAll(): boolean {
    const state = this.getState();
    if (state.disabled || state.value.length === 0) {
      return false;
    }
    this.commitValue("");
    return true;
  }

  handleBiometricPress(): boolean {
    if (this.getState().disabled) {
      return false;
    }
    this.#onBiometric?.();
    return true;
  }

  handlePasteEvent(event: unknown): "none" | "step" | "complete" {
    const state = this.getState();
    if (state.disabled) {
      return "none";
    }
    const pastedText = PinPadController.extractPastedText(event);
    const digitsOnly = LocaleNumberParser.normalizeUnicodeDigits(pastedText)
      .replaceAll(/\D/g, "")
      .slice(0, state.length);
    if (digitsOnly.length === 0) {
      return "none";
    }
    if (typeof event === "object" && event !== null) {
      const preventDefaultFn: unknown = Reflect.get(event, "preventDefault");
      if (typeof preventDefaultFn === "function") {
        Reflect.apply(preventDefaultFn, event, []);
      }
    }
    const completed = this.commitValue(digitsOnly);
    return completed ? "complete" : "step";
  }

  setHoveredKey(keyId: string, next: string | null): void {
    this.model.setHoveredKey(keyId, next);
  }

  setPressedKey(keyId: string, next: string | null): void {
    this.model.setPressedKey(keyId, next);
  }

  setFocusedKey(keyId: string, next: string | null): void {
    this.model.setFocusedKey(keyId, next);
  }

  deriveKeyState(keyId: string, keyDisabled: boolean): SurfaceInteractionState {
    return this.model.deriveKeyState(keyId, keyDisabled);
  }
}
