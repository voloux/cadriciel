import { BaseModel } from "@voloux/ui/core";

import { clampNumericValue } from "../utils/clamp_numeric_value.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { NumberInputState } from "../types/number_input_state.js";
import type { NumberInputSyncOptions } from "../types/number_input_sync_options.js";

export class NumberInputModel extends BaseModel<NumberInputState> {
  constructor(
    initialValue = 0,
    min?: number,
    max?: number,
    step = 1,
    precision?: number,
    controlled = false,
  ) {
    super({
      value: clampNumericValue(initialValue, min, max, precision),
      controlled,
      draftText: undefined,
      focused: false,
      hovered: false,
      disabled: false,
      readOnly: false,
      invalid: false,
      min,
      max,
      step,
      precision,
    });
  }

  static formatDisplay(value: number, precision: number | undefined): string {
    if (precision !== undefined && precision >= 0) {
      return value.toFixed(precision);
    }
    return String(value);
  }

  syncExternal(options: NumberInputSyncOptions): void {
    this.syncStateSilent((prev) => {
      const nextValue =
        options.controlled && options.value !== undefined ? options.value : prev.value;
      if (
        Object.is(prev.value, nextValue) &&
        prev.controlled === options.controlled &&
        prev.min === options.min &&
        prev.max === options.max &&
        prev.step === options.step &&
        prev.precision === options.precision &&
        prev.disabled === options.disabled &&
        prev.readOnly === options.readOnly &&
        prev.invalid === options.invalid
      ) {
        return prev;
      }
      return {
        ...prev,
        value: nextValue,
        controlled: options.controlled,
        min: options.min,
        max: options.max,
        step: options.step,
        precision: options.precision,
        disabled: options.disabled,
        readOnly: options.readOnly,
        invalid: options.invalid,
      };
    });
  }

  setValue(nextValue: number, clearDraft: boolean): void {
    this.updateState((prev) => ({
      ...prev,
      value: prev.controlled ? prev.value : nextValue,
      draftText: clearDraft ? undefined : prev.draftText,
    }));
  }

  setDraftText(draftText: string | undefined): void {
    this.updateState((prev) => (prev.draftText === draftText ? prev : { ...prev, draftText }));
  }

  setFocused(focused: boolean): void {
    this.updateState((prev) => (prev.focused === focused ? prev : { ...prev, focused }));
  }

  setHovered(hovered: boolean): void {
    this.updateState((prev) => (prev.hovered === hovered ? prev : { ...prev, hovered }));
  }

  deriveSurfaceState(): SurfaceInteractionState {
    const state = this.getState();
    if (state.disabled) {
      return "disabled";
    }
    if (state.focused) {
      return "focus";
    }
    if (state.invalid) {
      return "invalid";
    }
    if (state.hovered) {
      return "hover";
    }
    return "rest";
  }

  canDecrement(): boolean {
    const state = this.getState();
    return (
      !state.disabled && !state.readOnly && (state.min === undefined || state.value > state.min)
    );
  }

  canIncrement(): boolean {
    const state = this.getState();
    return (
      !state.disabled && !state.readOnly && (state.max === undefined || state.value < state.max)
    );
  }
}
