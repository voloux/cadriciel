import { BaseModel } from "@voloux/ui/core";

import type { RatingFillState } from "../types/rating_fill_state.js";
import type { RatingState } from "../types/rating_state.js";

export class RatingModel extends BaseModel<RatingState> {
  #controlled: boolean;

  constructor(options: {
    readonly initialValue?: number | undefined;
    readonly controlled?: boolean | undefined;
    readonly max?: number | undefined;
    readonly allowHalf?: boolean | undefined;
    readonly readOnly?: boolean | undefined;
    readonly disabled?: boolean | undefined;
  }) {
    const max = options.max !== undefined && options.max > 0 ? Math.floor(options.max) : 5;
    const allowHalf = options.allowHalf === true;
    const step = allowHalf ? 0.5 : 1;
    const value = RatingModel.clampRating(options.initialValue ?? 0, max, step);

    super({
      value,
      max,
      allowHalf,
      step,
      readOnly: options.readOnly === true,
      disabled: options.disabled === true,
      focused: false,
      hoverValue: null,
      committedStar: null,
    });
    this.#controlled = options.controlled === true;
  }

  static clampRating(raw: number, max: number, step: number): number {
    const clamped = Math.max(0, Math.min(max, raw));
    const steps = Math.round(clamped / step);
    return Math.max(0, Math.min(max, steps * step));
  }

  static resolveFillState(
    currentValue: number,
    starNumber: number,
    allowHalf: boolean,
  ): RatingFillState {
    if (currentValue >= starNumber) {
      return "full";
    }
    if (allowHalf && currentValue >= starNumber - 0.5) {
      return "half";
    }
    return "empty";
  }

  syncExternal(options: {
    readonly controlled: boolean;
    readonly value?: number | undefined;
    readonly max: number;
    readonly allowHalf: boolean;
    readonly readOnly: boolean;
    readonly disabled: boolean;
  }): void {
    this.#controlled = options.controlled;
    const step = options.allowHalf ? 0.5 : 1;
    this.syncStateSilent((prev) => {
      const nextValue = RatingModel.clampRating(
        options.controlled ? (options.value ?? 0) : prev.value,
        options.max,
        step,
      );
      if (
        prev.value === nextValue &&
        prev.max === options.max &&
        prev.allowHalf === options.allowHalf &&
        prev.step === step &&
        prev.readOnly === options.readOnly &&
        prev.disabled === options.disabled
      ) {
        return prev;
      }
      return {
        ...prev,
        value: nextValue,
        max: options.max,
        allowHalf: options.allowHalf,
        step,
        readOnly: options.readOnly,
        disabled: options.disabled,
      };
    });
  }

  isInteractive(): boolean {
    const state = this.getState();
    return !state.readOnly && !state.disabled;
  }

  commitValue(nextRaw: number): number | null {
    const state = this.getState();
    if (!this.isInteractive()) {
      return null;
    }
    const next = RatingModel.clampRating(nextRaw, state.max, state.step);
    if (next === state.value) {
      return null;
    }
    if (!this.#controlled) {
      this.updateState((prev) => (prev.value === next ? prev : { ...prev, value: next }));
    }
    return next;
  }

  setFocused(focused: boolean): void {
    this.updateState((prev) => (prev.focused === focused ? prev : { ...prev, focused }));
  }

  setHoverValue(hoverValue: number | null): void {
    this.updateState((prev) => (prev.hoverValue === hoverValue ? prev : { ...prev, hoverValue }));
  }

  setHoverValueIfEmpty(starNumber: number): void {
    this.updateState((prev) =>
      prev.hoverValue !== null ? prev : { ...prev, hoverValue: starNumber },
    );
  }

  clearHoverForStar(starNumber: number): void {
    this.updateState((prev) =>
      prev.hoverValue === starNumber || prev.hoverValue === starNumber - 0.5
        ? { ...prev, hoverValue: null }
        : prev,
    );
  }

  setCommittedStar(starNumber: number | null): void {
    this.updateState((prev) =>
      prev.committedStar === starNumber ? prev : { ...prev, committedStar: starNumber },
    );
  }
}
