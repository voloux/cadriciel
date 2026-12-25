import type { ChartScaleOptions } from "../types/chart_scale_options.js";
import type { ChartScaleResult } from "../types/chart_scale_result.js";

export class ChartScaleEngine {
  static computeChartScales(options: ChartScaleOptions): ChartScaleResult {
    const tickCount = Math.max(2, Math.floor(options.tickCount ?? 5));
    let minVal = Number.POSITIVE_INFINITY;
    let maxVal = Number.NEGATIVE_INFINITY;

    for (const v of options.values) {
      if (Number.isFinite(v)) {
        if (v < minVal) {
          minVal = v;
        }
        if (v > maxVal) {
          maxVal = v;
        }
      }
    }

    if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
      minVal = 0;
      maxVal = 1;
    }

    if (options.includeZero === true) {
      minVal = Math.min(0, minVal);
      maxVal = Math.max(0, maxVal);
    }

    if (minVal === maxVal) {
      maxVal = minVal + 1;
    }

    const rawStep = (maxVal - minVal) / (tickCount - 1);
    const step = ChartScaleEngine.#niceStep(rawStep);
    const niceMin = Math.floor(minVal / step) * step;
    const niceMax = Math.ceil(maxVal / step) * step;

    const ticks: number[] = [];
    const totalSteps = Math.max(1, Math.round((niceMax - niceMin) / step));
    for (let i = 0; i <= totalSteps; i += 1) {
      // Twelve digits are more than any axis shows, and few enough to hide rounding errors.
      ticks.push(Number((niceMin + i * step).toPrecision(12)));
    }

    const [rangeStart, rangeEnd] = options.range;
    const domainSpan = niceMax - niceMin;
    const rangeSpan = rangeEnd - rangeStart;

    return {
      domain: [niceMin, niceMax],
      range: [rangeStart, rangeEnd],
      ticks,
      step,
      mapValue: (value) => {
        if (domainSpan === 0) {
          return rangeStart;
        }
        return rangeStart + ((value - niceMin) / domainSpan) * rangeSpan;
      },
      invertCoordinate: (coordinate) => {
        if (rangeSpan === 0) {
          return niceMin;
        }
        return niceMin + ((coordinate - rangeStart) / rangeSpan) * domainSpan;
      },
    };
  }

  static #niceStep(rawStep: number): number {
    if (rawStep <= 0 || !Number.isFinite(rawStep)) {
      return 1;
    }
    const exponent = Math.floor(Math.log10(rawStep));
    const power = 10 ** exponent;
    const fraction = rawStep / power;
    if (fraction <= 1) {
      return power;
    }
    if (fraction <= 2) {
      return 2 * power;
    }
    if (fraction <= 5) {
      return 5 * power;
    }
    return 10 * power;
  }

  computeChartScales(options: ChartScaleOptions): ChartScaleResult {
    return ChartScaleEngine.computeChartScales(options);
  }
}
