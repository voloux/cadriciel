import { BaseModel, RangeModel } from "@voloux/ui/core";

import type { BoundingRect } from "@voloux/ui/core";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { SliderState } from "../types/slider_state.js";

export class SliderModel extends BaseModel<SliderState> {
  #controlled: boolean;

  constructor(options: {
    readonly min?: number | undefined;
    readonly max?: number | undefined;
    readonly step?: number | undefined;
    readonly initialValue?: number | undefined;
    readonly controlled?: boolean | undefined;
    readonly disabled?: boolean | undefined;
  }) {
    const min = options.min ?? 0;
    const max = options.max ?? 100;
    const step = options.step !== undefined && options.step > 0 ? options.step : 1;
    const range = new RangeModel({ min, max, step, initialValues: [options.initialValue ?? min] });
    const value = range.getValues()[0];
    const percent = range.getPercentages()[0] * 100;

    super({
      value,
      percent,
      min,
      max,
      step,
      disabled: options.disabled === true,
      focused: false,
      dragging: false,
      thumbHovered: false,
      trackRect: { x: 0, y: 0, width: 200, height: 24 },
    });
    this.#controlled = options.controlled === true;
  }

  syncExternal(options: {
    readonly controlled: boolean;
    readonly value?: number | undefined;
    readonly min: number;
    readonly max: number;
    readonly step: number;
    readonly disabled: boolean;
  }): void {
    this.#controlled = options.controlled;
    this.syncStateSilent((prev) => {
      const rawValue = options.controlled ? (options.value ?? options.min) : prev.value;
      const range = new RangeModel({
        min: options.min,
        max: options.max,
        step: options.step,
        initialValues: [rawValue],
      });
      const nextValue = range.getValues()[0];
      const nextPercent = range.getPercentages()[0] * 100;
      if (
        prev.value === nextValue &&
        prev.percent === nextPercent &&
        prev.min === options.min &&
        prev.max === options.max &&
        prev.step === options.step &&
        prev.disabled === options.disabled
      ) {
        return prev;
      }
      return {
        ...prev,
        value: nextValue,
        percent: nextPercent,
        min: options.min,
        max: options.max,
        step: options.step,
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
      initialValues: [state.value],
    });
  }

  commitSnappedValue(updated: number): void {
    if (this.#controlled) {
      return;
    }
    const state = this.getState();
    const range = new RangeModel({
      min: state.min,
      max: state.max,
      step: state.step,
      initialValues: [updated],
    });
    const value = range.getValues()[0];
    const percent = range.getPercentages()[0] * 100;
    this.updateState((prev) =>
      prev.value === value && prev.percent === percent ? prev : { ...prev, value, percent },
    );
  }

  setFocused(focused: boolean): void {
    this.updateState((prev) => (prev.focused === focused ? prev : { ...prev, focused }));
  }

  setDragging(dragging: boolean): void {
    this.updateState((prev) => (prev.dragging === dragging ? prev : { ...prev, dragging }));
  }

  setThumbHovered(thumbHovered: boolean): void {
    this.updateState((prev) => {
      const next = prev.disabled ? false : thumbHovered;
      return prev.thumbHovered === next ? prev : { ...prev, thumbHovered: next };
    });
  }

  setTrackRect(trackRect: BoundingRect): void {
    this.updateState((prev) =>
      prev.trackRect.x === trackRect.x &&
      prev.trackRect.y === trackRect.y &&
      prev.trackRect.width === trackRect.width &&
      prev.trackRect.height === trackRect.height
        ? prev
        : { ...prev, trackRect },
    );
  }

  deriveThumbSurfaceState(): SurfaceInteractionState {
    const state = this.getState();
    if (state.disabled) {
      return "disabled";
    }
    if (state.dragging) {
      return "press";
    }
    if (state.focused) {
      return "focus";
    }
    if (state.thumbHovered) {
      return "hover";
    }
    return "rest";
  }
}
