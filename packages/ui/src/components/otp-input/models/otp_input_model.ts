import { BaseModel, OtpModel } from "@voloux/ui/core";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { OtpCellSlot } from "../types/otp_cell_slot.js";
import type { OtpInputState } from "../types/otp_input_state.js";
import type { OtpInputSyncOptions } from "../types/otp_input_sync_options.js";

export class OtpInputModel extends BaseModel<OtpInputState> {
  constructor(initialValue = "", length = 6, alphanumeric = false, controlled = false) {
    const clampedLength = Math.max(4, Math.min(8, Math.floor(length)));
    const coreModel = new OtpModel({ length: clampedLength, alphanumeric, initialValue });
    super({
      value: initialValue,
      controlled,
      length: clampedLength,
      alphanumeric,
      focusedIndex: null,
      disabled: false,
      invalid: false,
      cells: coreModel.getCells(),
    });
  }

  static buildSlots(length: number): readonly OtpCellSlot[] {
    const result: OtpCellSlot[] = [];
    for (let index = 0; index < length; index += 1) {
      result.push({ id: `otp-slot-${String(index)}`, index });
    }
    return result;
  }

  static deriveCellState(
    disabled: boolean,
    focused: boolean,
    invalid: boolean,
  ): SurfaceInteractionState {
    if (disabled) {
      return "disabled";
    }
    if (focused) {
      return "focus";
    }
    if (invalid) {
      return "invalid";
    }
    return "rest";
  }

  syncExternal(options: OtpInputSyncOptions): void {
    this.syncStateSilent((prev) => {
      const nextValue =
        options.controlled && options.value !== undefined ? options.value : prev.value;
      if (
        prev.value === nextValue &&
        prev.controlled === options.controlled &&
        prev.length === options.length &&
        prev.alphanumeric === options.alphanumeric &&
        prev.disabled === options.disabled &&
        prev.invalid === options.invalid
      ) {
        return prev;
      }
      const coreModel = new OtpModel({
        length: options.length,
        alphanumeric: options.alphanumeric,
        initialValue: nextValue,
      });
      return {
        ...prev,
        value: nextValue,
        controlled: options.controlled,
        length: options.length,
        alphanumeric: options.alphanumeric,
        disabled: options.disabled,
        invalid: options.invalid,
        cells: coreModel.getCells(),
      };
    });
  }

  applyValue(nextValue: string): void {
    this.updateState((prev) => {
      if (prev.controlled) {
        return prev;
      }
      const coreModel = new OtpModel({
        length: prev.length,
        alphanumeric: prev.alphanumeric,
        initialValue: nextValue,
      });
      return { ...prev, value: nextValue, cells: coreModel.getCells() };
    });
  }

  setFocusedIndex(index: number): void {
    this.updateState((prev) =>
      prev.focusedIndex === index ? prev : { ...prev, focusedIndex: index },
    );
  }

  clearFocusedIndex(index: number): void {
    this.updateState((prev) =>
      prev.focusedIndex === index ? { ...prev, focusedIndex: null } : prev,
    );
  }
}
