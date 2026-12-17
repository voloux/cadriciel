import { BaseModel, RangeModel } from "@voloux/ui/core";

import type { BoundingRect } from "@voloux/ui/core";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { RangeSliderState } from "../types/range_slider_state.js";

export class RangeSliderModel extends BaseModel<RangeSliderState> {
  #controlled: boolean;

  constructor(options: {
    readonly min?: number | undefined;
    readonly max?: number | undefined;
    readonly step?: number | undefined;
    readonly minGap?: number | undefined;
    readonly initialValue?: readonly [number, number] | undefined;
    readonly controlled?: boolean | undefined;
    readonly disabled?: boolean | undefined;
  }) {
    const min = options.min ?? 0;
    const max = options.max ?? 100;
    const step = options.step !== undefined && options.step > 0 ? options.step : 1;
    const minGap = Math.max(0, options.minGap ?? 0);
    const trackRect: BoundingRect = { x: 0, y: 0, width: 240, height: 24 };
    const initial = options.initialValue ?? [min, max];
    const derived = RangeSliderModel.#derive(
      min,
      max,
      step,
      minGap,
      initial[0],
      initial[1],
      trackRect.width,
    );

    super({
      ...derived,
      min,
      max,
      step,
      minGap,
      disabled: options.disabled === true,
      focusedThumb: null,
      activeThumb: null,
      hoveredThumb: null,
      isPanning: false,
      trackRect,
    });
    this.#controlled = options.controlled === true;
  }

  static #derive(
    min: number,
    max: number,
    step: number,
    minGap: number,
    rawLow: number,
    rawHigh: number,
    trackWidth: number,
  ): {
    readonly low: number;
    readonly high: number;
    readonly lowPercent: number;
    readonly highPercent: number;
    readonly mergedTooltips: boolean;
  } {
    const range = new RangeModel({ min, max, step, minGap, initialValues: [rawLow, rawHigh] });
    const values = range.getValues();
    const low = values[0];
    const high = values.length === 2 ? values[1] : values[0];
    const percentages = range.getPercentages();
    const lowPercent = percentages[0] * 100;
    const highPercent = (percentages.length === 2 ? percentages[1] : percentages[0]) * 100;
    const mergedTooltips = range.shouldMergeTooltips(trackWidth, 48);
    return { low, high, lowPercent, highPercent, mergedTooltips };
  }

  syncExternal(options: {
    readonly controlled: boolean;
    readonly value?: readonly [number, number] | undefined;
    readonly min: number;
    readonly max: number;
    readonly step: number;
    readonly minGap: number;
    readonly disabled: boolean;
  }): void {
    this.#controlled = options.controlled;
    this.syncStateSilent((prev) => {
      const rawLow =
        options.controlled && options.value !== undefined ? options.value[0] : prev.low;
      const rawHigh =
        options.controlled && options.value !== undefined ? options.value[1] : prev.high;
      const derived = RangeSliderModel.#derive(
        options.min,
        options.max,
        options.step,
        options.minGap,
        rawLow,
        rawHigh,
        prev.trackRect.width,
      );
      if (
        prev.low === derived.low &&
        prev.high === derived.high &&
        prev.lowPercent === derived.lowPercent &&
        prev.highPercent === derived.highPercent &&
        prev.mergedTooltips === derived.mergedTooltips &&
        prev.min === options.min &&
        prev.max === options.max &&
        prev.step === options.step &&
        prev.minGap === options.minGap &&
        prev.disabled === options.disabled
      ) {
        return prev;
      }
      return {
        ...prev,
        ...derived,
        min: options.min,
        max: options.max,
        step: options.step,
        minGap: options.minGap,
        disabled: options.disabled,
      };
    });
  }

  createRangeModel(): RangeModel {
    const state = this.getState();
    return new RangeModel({
      min: state.min,
      max: state.max,
      step: state.step,
      minGap: state.minGap,
      initialValues: [state.low, state.high],
    });
  }

  commitTuple(nextTuple: readonly [number, number]): void {
    if (this.#controlled) {
      return;
    }
    this.updateState((prev) => {
      const derived = RangeSliderModel.#derive(
        prev.min,
        prev.max,
        prev.step,
        prev.minGap,
        nextTuple[0],
        nextTuple[1],
        prev.trackRect.width,
      );
      if (
        prev.low === derived.low &&
        prev.high === derived.high &&
        prev.lowPercent === derived.lowPercent &&
        prev.highPercent === derived.highPercent &&
        prev.mergedTooltips === derived.mergedTooltips
      ) {
        return prev;
      }
      return { ...prev, ...derived };
    });
  }

  setFocusedThumb(thumb: 0 | 1 | null): void {
    this.updateState((prev) =>
      prev.focusedThumb === thumb ? prev : { ...prev, focusedThumb: thumb },
    );
  }

  setActiveThumb(thumb: 0 | 1 | null): void {
    this.updateState((prev) =>
      prev.activeThumb === thumb ? prev : { ...prev, activeThumb: thumb },
    );
  }

  setHoveredThumb(thumb: 0 | 1 | null): void {
    this.updateState((prev) => {
      const next = prev.disabled ? null : thumb;
      return prev.hoveredThumb === next ? prev : { ...prev, hoveredThumb: next };
    });
  }

  clearHoveredThumb(thumb: 0 | 1): void {
    this.updateState((prev) =>
      prev.hoveredThumb === thumb ? { ...prev, hoveredThumb: null } : prev,
    );
  }

  setIsPanning(isPanning: boolean): void {
    this.updateState((prev) => (prev.isPanning === isPanning ? prev : { ...prev, isPanning }));
  }

  setTrackRect(trackRect: BoundingRect): void {
    this.updateState((prev) => {
      if (
        prev.trackRect.x === trackRect.x &&
        prev.trackRect.y === trackRect.y &&
        prev.trackRect.width === trackRect.width &&
        prev.trackRect.height === trackRect.height
      ) {
        return prev;
      }
      const derived = RangeSliderModel.#derive(
        prev.min,
        prev.max,
        prev.step,
        prev.minGap,
        prev.low,
        prev.high,
        trackRect.width,
      );
      return { ...prev, ...derived, trackRect };
    });
  }

  deriveThumbSurfaceState(thumb: 0 | 1): SurfaceInteractionState {
    const state = this.getState();
    if (state.disabled) {
      return "disabled";
    }
    if (state.activeThumb === thumb) {
      return "press";
    }
    if (state.focusedThumb === thumb) {
      return "focus";
    }
    if (state.hoveredThumb === thumb) {
      return "hover";
    }
    return "rest";
  }
}
