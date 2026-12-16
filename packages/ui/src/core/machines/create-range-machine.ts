import type { RangeMachine } from "../types/range-machine.js";

export function createRangeMachine(options: {
  readonly min: number;
  readonly max: number;
  readonly step?: number | undefined;
  readonly minGap?: number | undefined;
  readonly allowCrossover?: boolean | undefined;
  readonly initialValues: readonly [number] | readonly [number, number];
}): RangeMachine {
  const min = options.min;
  const max = Math.max(options.min, options.max);
  const step = options.step !== undefined && options.step > 0 ? options.step : 1;
  const minGap = Math.max(0, options.minGap ?? 0);
  const allowCrossover = options.allowCrossover ?? false;
  const isDual = options.initialValues.length === 2;

  function snap(value: number): number {
    // NaN survives Math.min/Math.max and would be stored as a thumb value for good
    if (Number.isNaN(value)) {
      return min;
    }
    const clamped = Math.max(min, Math.min(max, value));
    const steps = Math.round((clamped - min) / step);
    const snapped = min + steps * step;
    const rounded = Math.round(snapped * 1_000_000) / 1_000_000;
    return Math.max(min, Math.min(max, rounded));
  }

  let low = snap(options.initialValues[0]);
  let high = isDual ? snap(options.initialValues[1]) : low;

  if (isDual && high - low < minGap) {
    high = snap(Math.min(max, low + minGap));
    if (high - low < minGap) {
      low = snap(Math.max(min, high - minGap));
    }
  }

  function getValues(): readonly [number] | readonly [number, number] {
    if (!isDual) {
      return [low];
    }
    return [low, high];
  }

  function setThumbValue(
    thumbIndex: 0 | 1,
    rawValue: number,
  ): readonly [number] | readonly [number, number] {
    // A pointer ratio computed against a zero-width track is 0 / 0: keep the current values
    if (Number.isNaN(rawValue)) {
      return getValues();
    }
    const next = snap(rawValue);
    if (!isDual) {
      low = next;
      return [low];
    }

    if (thumbIndex === 0) {
      if (allowCrossover && next > high) {
        low = high;
        high = snap(Math.max(low + minGap, next));
      } else {
        low = snap(Math.min(next, high - minGap));
      }
      return [low, high];
    }

    if (allowCrossover && next < low) {
      high = low;
      low = snap(Math.min(high - minGap, next));
    } else {
      high = snap(Math.max(next, low + minGap));
    }
    return [low, high];
  }

  function panTrack(delta: number): readonly [number] | readonly [number, number] {
    if (Number.isNaN(delta)) {
      return getValues();
    }
    if (!isDual) {
      low = snap(low + delta);
      return [low];
    }
    const span = high - low;
    let nextLow = low + delta;
    let nextHigh = high + delta;

    if (nextLow < min) {
      nextLow = min;
      nextHigh = min + span;
    }
    if (nextHigh > max) {
      nextHigh = max;
      nextLow = max - span;
    }

    low = snap(nextLow);
    high = snap(Math.max(low + minGap, nextHigh));
    return [low, high];
  }

  function getPercentages(): readonly [number] | readonly [number, number] {
    const span = max - min;
    const toPercent = (v: number): number => (span === 0 ? 0 : (v - min) / span);
    if (!isDual) {
      return [toPercent(low)];
    }
    return [toPercent(low), toPercent(high)];
  }

  function shouldMergeTooltips(trackWidthPx: number, minTooltipGapPx?: number): boolean {
    if (!isDual) {
      return false;
    }
    const threshold = minTooltipGapPx ?? 48;
    const span = max - min;
    if (span === 0) {
      return true;
    }
    const pxDistance = ((high - low) / span) * trackWidthPx;
    return pxDistance < threshold;
  }

  return { getValues, setThumbValue, panTrack, getPercentages, shouldMergeTooltips };
}
