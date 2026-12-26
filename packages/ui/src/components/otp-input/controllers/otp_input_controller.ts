import { BaseController, LocaleNumberParser, OtpController } from "@voloux/ui/core";

import { OtpInputModel } from "../models/otp_input_model.js";
import { focusOtpCell } from "../utils/focus_otp_cell.js";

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
    const state = this.getState();
    if (state.disabled) {
      return;
    }
    const coreController = new OtpController({
      length: state.length,
      alphanumeric: state.alphanumeric,
      initialValue: state.value,
    });
    const wasComplete = coreController.isComplete();
    const result = coreController.setCell(index, rawInput);
    this.#syncResult(
      result.value,
      result.activeIndex,
      wasComplete,
      coreController.isComplete(),
      cellNodes,
    );
  }

  handleCellKeyDown(
    index: number,
    event: OtpKeyEvent,
    cellNodes?: ReadonlyMap<number, unknown>,
  ): void {
    const state = this.getState();
    if (state.disabled) {
      return;
    }
    if (event.key === "Backspace") {
      event.preventDefault();
      const coreController = new OtpController({
        length: state.length,
        alphanumeric: state.alphanumeric,
        initialValue: state.value,
      });
      const wasComplete = coreController.isComplete();
      const result = coreController.backspace(index);
      this.#syncResult(
        result.value,
        result.activeIndex,
        wasComplete,
        coreController.isComplete(),
        cellNodes,
      );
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
    const state = this.getState();
    if (state.disabled) {
      return;
    }
    const cleaned = OtpInputController.normalizePastedCode(pastedText, state.alphanumeric);
    if (cleaned.length === 0) {
      return;
    }
    const coreController = new OtpController({
      length: state.length,
      alphanumeric: state.alphanumeric,
      initialValue: state.value,
    });
    const wasComplete = coreController.isComplete();
    const startIndex = cleaned.length >= state.length ? 0 : index;
    const result = coreController.setCell(startIndex, cleaned);
    this.#syncResult(
      result.value,
      result.activeIndex,
      wasComplete,
      coreController.isComplete(),
      cellNodes,
    );
  }

  handleCellFocus(index: number): void {
    this.model.setFocusedIndex(index);
  }

  handleCellBlur(index: number): void {
    this.model.clearFocusedIndex(index);
  }

  #syncResult(
    nextValue: string,
    nextActiveIndex: number,
    wasComplete: boolean,
    nowComplete: boolean,
    cellNodes?: ReadonlyMap<number, unknown>,
  ): void {
    const { value } = this.getState();
    this.model.applyValue(nextValue);
    if (nextValue !== value) {
      this.#onChange?.(nextValue);
    }
    if (nowComplete && !wasComplete) {
      this.#onComplete?.(nextValue);
    }
    focusOtpCell(cellNodes?.get(nextActiveIndex));
  }
}
