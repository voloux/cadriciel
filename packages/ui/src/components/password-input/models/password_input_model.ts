import { BaseModel } from "@voloux/ui/core";

import { evaluatePasswordStrength } from "../utils/evaluate_password_strength.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { PasswordInputState } from "../types/password_input_state.js";
import type { PasswordInputSyncOptions } from "../types/password_input_sync_options.js";
import type { PasswordStrengthResult } from "../types/password_strength_result.js";

export class PasswordInputModel extends BaseModel<PasswordInputState> {
  static readonly STRENGTH_SEGMENTS: ReadonlyArray<{
    readonly id: string;
    readonly threshold: number;
  }> = [
    { id: "segment-1", threshold: 1 },
    { id: "segment-2", threshold: 2 },
    { id: "segment-3", threshold: 3 },
    { id: "segment-4", threshold: 4 },
  ];

  constructor(initialValue = "", controlled = false) {
    super({
      value: initialValue,
      controlled,
      revealed: false,
      focused: false,
      hovered: false,
      detectedCapsLock: false,
      disabled: false,
      readOnly: false,
      invalid: false,
    });
  }

  syncExternal(options: PasswordInputSyncOptions): void {
    this.syncStateSilent((prev) => {
      const nextValue =
        options.controlled && options.value !== undefined ? options.value : prev.value;
      if (
        prev.value === nextValue &&
        prev.controlled === options.controlled &&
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
        disabled: options.disabled,
        readOnly: options.readOnly,
        invalid: options.invalid,
      };
    });
  }

  setValue(nextValue: string): void {
    this.updateState((prev) =>
      prev.controlled || prev.value === nextValue ? prev : { ...prev, value: nextValue },
    );
  }

  toggleRevealed(): void {
    this.updateState((prev) => (prev.disabled ? prev : { ...prev, revealed: !prev.revealed }));
  }

  setDetectedCapsLock(active: boolean): void {
    this.updateState((prev) =>
      prev.detectedCapsLock === active ? prev : { ...prev, detectedCapsLock: active },
    );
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

  getStrength(): PasswordStrengthResult {
    return evaluatePasswordStrength(this.getState().value);
  }
}
