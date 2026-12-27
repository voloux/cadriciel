import {
  BaseController,
  LocaleNumberParser,
  OtpController,
  isBrowserShortcut,
} from "@voloux/ui/core";

import { OtpInputModel } from "../models/otp_input_model.js";
import { focusOtpCell } from "../utils/focus_otp_cell.js";

import type { OtpChangeResult } from "@voloux/ui/core";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { OtpCellSlot } from "../types/otp_cell_slot.js";
import type { OtpInputState } from "../types/otp_input_state.js";
import type { OtpInputSyncOptions } from "../types/otp_input_sync_options.js";
import type { OtpKeyEvent } from "../types/otp_key_event.js";

export class OtpInputController extends BaseController<OtpInputState, OtpInputModel> {
  #onChange: ((value: string) => void) | undefined;
  #onComplete: ((value: string) => void) | undefined;

  constructor(
    initialValueOrModel?: string | OtpInputModel,
    length = 6,
    alphanumeric = false,
    controlled = false,
  ) {
    super(
      initialValueOrModel instanceof OtpInputModel
        ? initialValueOrModel
        : new OtpInputModel(initialValueOrModel ?? "", length, alphanumeric, controlled),
    );
  }

  static buildSlots(length: number): readonly OtpCellSlot[] {
    return OtpInputModel.buildSlots(length);
  }

  static deriveCellState(
    disabled: boolean,
    focused: boolean,
    invalid: boolean,
  ): SurfaceInteractionState {
    return OtpInputModel.deriveCellState(disabled, focused, invalid);
  }

  static normalizePastedCode(raw: string, alphanumeric: boolean): string {
    const digitNormalized = LocaleNumberParser.normalizeUnicodeDigits(raw);
    let normalized = "";
    for (const ch of digitNormalized) {
      const code = ch.codePointAt(0) ?? 0;
      if (code >= 65_313 && code <= 65_338) {
        normalized += String.fromCodePoint(code - 65_313 + 65);
      } else if (code >= 65_345 && code <= 65_370) {
        normalized += String.fromCodePoint(code - 65_345 + 97);
      } else {
        normalized += ch;
      }
    }
    const pattern = alphanumeric ? /[^a-zA-Z0-9]/g : /[^0-9]/g;
    return normalized.replaceAll(pattern, "");
  }

  syncOptions(options: OtpInputSyncOptions): void {
    this.#onChange = options.onChange;
    this.#onComplete = options.onComplete;
    this.model.syncExternal(options);
  }

  handleCellChange(
    index: number,
    rawInput: string,
    cellNodes?: ReadonlyMap<number, unknown>,
  ): void {
    const { alphanumeric, disabled } = this.getState();
    if (!disabled) {
      const typed = OtpInputController.normalizePastedCode(rawInput, alphanumeric);
      this.#editCode((code) => code.setCell(index, typed), cellNodes);
    }
  }

  handleCellKeyDown(
    index: number,
    event: OtpKeyEvent,
    cellNodes?: ReadonlyMap<number, unknown>,
  ): void {
    const state = this.getState();
    if (state.disabled || isBrowserShortcut(event)) {
      return;
    }
    if (event.key === "Backspace") {
      event.preventDefault();
      this.#editCode((code) => code.backspace(index), cellNodes);
      return;
    }
    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      focusOtpCell(cellNodes?.get(index - 1));
      return;
    }
    if (event.key === "ArrowRight" && index < state.length - 1) {
      event.preventDefault();
      focusOtpCell(cellNodes?.get(index + 1));
    }
  }

  handleCellPaste(
    index: number,
    pastedText: string,
    cellNodes?: ReadonlyMap<number, unknown>,
  ): void {
    const { alphanumeric, disabled, length } = this.getState();
    const pasted = OtpInputController.normalizePastedCode(pastedText, alphanumeric);
    if (!disabled && pasted.length > 0) {
      const startIndex = pasted.length >= length ? 0 : index;
      this.#editCode((code) => code.setCell(startIndex, pasted), cellNodes);
    }
  }

  handleCellFocus(index: number): void {
    this.model.setFocusedIndex(index);
  }

  handleCellBlur(index: number): void {
    this.model.clearFocusedIndex(index);
  }

  #editCode(
    edit: (code: OtpController) => OtpChangeResult,
    cellNodes?: ReadonlyMap<number, unknown>,
  ): void {
    const { alphanumeric, length, value } = this.getState();
    const code = new OtpController({ length, alphanumeric, initialValue: value });
    const result = edit(code);
    this.model.applyValue(result.value);
    if (result.value !== value) {
      this.#onChange?.(result.value);
      // Replacing a digit of a full code makes another one that is as full.
      if (code.isComplete()) {
        this.#onComplete?.(result.value);
      }
    }
    focusOtpCell(cellNodes?.get(result.activeIndex));
  }
}
