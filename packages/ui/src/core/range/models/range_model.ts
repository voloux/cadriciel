import { BaseModel } from "../../mvc/index.js";

import type { RangeOptions } from "../types/range_options.js";
import type { RangeState } from "../types/range_state.js";
import type { RangeValues } from "../types/range_values.js";

export class RangeModel extends BaseModel<RangeState> {
  readonly #min: number;
  readonly #max: number;
  readonly #step: number;
  readonly #minGap: number;
  readonly #allowCrossover: boolean;
  readonly #isDual: boolean;
  #low: number;
  #high: number;

  constructor(options: RangeOptions) {
    const min = options.min;
    const max = Math.max(options.min, options.max);
    const step = options.step !== undefined && options.step > 0 ? options.step : 1;
    const minGap = Math.max(0, options.minGap ?? 0);
    const allowCrossover = options.allowCrossover ?? false;
    const isDual = options.initialValues.length === 2;

    let low = RangeModel.#snapValue(options.initialValues[0], min, max, step);
    let high = isDual ? RangeModel.#snapValue(options.initialValues[1], min, max, step) : low;

    if (isDual && high - low < minGap) {
      high = RangeModel.#snapValue(Math.min(max, low + minGap), min, max, step);
      if (high - low < minGap) {
        low = RangeModel.#snapValue(Math.max(min, high - minGap), min, max, step);
      }
    }

    const initialValues: RangeValues = isDual ? [low, high] : [low];
    super({ values: initialValues, min, max, step, minGap, allowCrossover });
    this.#min = min;
    this.#max = max;
    this.#step = step;
    this.#minGap = minGap;
    this.#allowCrossover = allowCrossover;
    this.#isDual = isDual;
    this.#low = low;
    this.#high = high;
  }

  static #snapValue(value: number, min: number, max: number, step: number): number {
    if (Number.isNaN(value)) {
      return min;
    }
    const clamped = Math.max(min, Math.min(max, value));
    const steps = Math.round((clamped - min) / step);
    const snapped = min + steps * step;
    const rounded = Math.round(snapped * 1_000_000) / 1_000_000;
    return Math.max(min, Math.min(max, rounded));
  }

  getValues(): RangeValues {
    if (!this.#isDual) {
      return [this.#low];
    }
    return [this.#low, this.#high];
  }

  setThumbValue(thumbIndex: 0 | 1, rawValue: number): RangeValues {
    if (Number.isNaN(rawValue)) {
      return this.getValues();
    }
    const next = this.#snap(rawValue);
    if (!this.#isDual) {
      this.#low = next;
      return this.#commit();
    }

    if (thumbIndex === 0) {
      if (this.#allowCrossover && next > this.#high) {
        this.#low = this.#high;
        this.#high = this.#snap(Math.max(this.#low + this.#minGap, next));
      } else {
        this.#low = this.#snap(Math.min(next, this.#high - this.#minGap));
      }
      return this.#commit();
    }

    if (this.#allowCrossover && next < this.#low) {
      this.#high = this.#low;
      this.#low = this.#snap(Math.min(this.#high - this.#minGap, next));
    } else {
      this.#high = this.#snap(Math.max(next, this.#low + this.#minGap));
    }
    return this.#commit();
  }

  panTrack(delta: number): RangeValues {
    if (Number.isNaN(delta)) {
      return this.getValues();
    }
    if (!this.#isDual) {
      this.#low = this.#snap(this.#low + delta);
      return this.#commit();
    }
    const span = this.#high - this.#low;
    let nextLow = this.#low + delta;
    let nextHigh = this.#high + delta;

    if (nextLow < this.#min) {
      nextLow = this.#min;
      nextHigh = this.#min + span;
    }
    if (nextHigh > this.#max) {
      nextHigh = this.#max;
      nextLow = this.#max - span;
    }

    this.#low = this.#snap(nextLow);
    this.#high = this.#snap(Math.max(this.#low + this.#minGap, nextHigh));
    return this.#commit();
  }

  getPercentages(): RangeValues {
    const span = this.#max - this.#min;
    const toPercent = (value: number): number => (span === 0 ? 0 : (value - this.#min) / span);
    if (!this.#isDual) {
      return [toPercent(this.#low)];
    }
    return [toPercent(this.#low), toPercent(this.#high)];
  }

  shouldMergeTooltips(trackWidthPx: number, minTooltipGapPx?: number): boolean {
    if (!this.#isDual) {
      return false;
    }
    const threshold = minTooltipGapPx ?? 48;
    const span = this.#max - this.#min;
    if (span === 0) {
      return true;
    }
    const pxDistance = ((this.#high - this.#low) / span) * trackWidthPx;
    return pxDistance < threshold;
  }

  #snap(value: number): number {
    return RangeModel.#snapValue(value, this.#min, this.#max, this.#step);
  }

  #commit(): RangeValues {
    const values = this.getValues();
    this.setState({
      values,
      min: this.#min,
      max: this.#max,
      step: this.#step,
      minGap: this.#minGap,
      allowCrossover: this.#allowCrossover,
    });
    return values;
  }
}
