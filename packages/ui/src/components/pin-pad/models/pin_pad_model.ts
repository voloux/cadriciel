import { BaseModel } from "@voloux/ui/core";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { PinDotSlot } from "../types/pin_dot_slot.js";
import type { PinPadState } from "../types/pin_pad_state.js";
import type { PinPadSyncOptions } from "../types/pin_pad_sync_options.js";

export class PinPadModel extends BaseModel<PinPadState> {
  constructor(initialValue = "", length = 4, controlled = false) {
    const clampedLength = Math.max(4, Math.min(8, Math.floor(length)));
    super({
      value: initialValue.replaceAll(/\D/g, "").slice(0, clampedLength),
      controlled,
      length: clampedLength,
      disabled: false,
      invalid: false,
      hoveredKey: null,
      pressedKey: null,
      focusedKey: null,
    });
  }

  static buildDotSlots(length: number): readonly PinDotSlot[] {
    const result: PinDotSlot[] = [];
    for (let index = 0; index < length; index += 1) {
      result.push({ id: `pin-dot-${String(index)}`, index });
    }
    return result;
  }

  static resolveKeyStateChange(
    prev: string | null,
    keyId: string,
    next: string | null,
  ): string | null {
    if (next !== null) {
      return next;
    }
    return prev === keyId ? null : prev;
  }

  syncExternal(options: PinPadSyncOptions): void {
    this.syncStateSilent((prev) => {
      const nextValue =
        options.controlled && options.value !== undefined
          ? options.value.replaceAll(/\D/g, "").slice(0, options.length)
          : prev.value.slice(0, options.length);
      if (
        prev.value === nextValue &&
        prev.controlled === options.controlled &&
        prev.length === options.length &&
        prev.disabled === options.disabled &&
        prev.invalid === options.invalid
      ) {
        return prev;
      }
      return {
        ...prev,
        value: nextValue,
        controlled: options.controlled,
        length: options.length,
        disabled: options.disabled,
        invalid: options.invalid,
      };
    });
  }

  setValue(nextValue: string): void {
    this.updateState((prev) =>
      prev.controlled || prev.value === nextValue ? prev : { ...prev, value: nextValue },
    );
  }

  setHoveredKey(keyId: string, next: string | null): void {
    this.updateState((prev) => {
      const resolved = PinPadModel.resolveKeyStateChange(prev.hoveredKey, keyId, next);
      return prev.hoveredKey === resolved ? prev : { ...prev, hoveredKey: resolved };
    });
  }

  setPressedKey(keyId: string, next: string | null): void {
    this.updateState((prev) => {
      const resolved = PinPadModel.resolveKeyStateChange(prev.pressedKey, keyId, next);
      return prev.pressedKey === resolved ? prev : { ...prev, pressedKey: resolved };
    });
  }

  setFocusedKey(keyId: string, next: string | null): void {
    this.updateState((prev) => {
      const resolved = PinPadModel.resolveKeyStateChange(prev.focusedKey, keyId, next);
      return prev.focusedKey === resolved ? prev : { ...prev, focusedKey: resolved };
    });
  }

  deriveKeyState(keyId: string, keyDisabled: boolean): SurfaceInteractionState {
    if (keyDisabled) {
      return "disabled";
    }
    const state = this.getState();
    if (state.pressedKey === keyId) {
      return "press";
    }
    if (state.focusedKey === keyId) {
      return "focus";
    }
    if (state.hoveredKey === keyId) {
      return "hover";
    }
    return "rest";
  }
}
