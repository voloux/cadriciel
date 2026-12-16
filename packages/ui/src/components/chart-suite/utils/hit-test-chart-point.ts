import { computeChartScales } from "@voloux/ui/core";

import type { ChartSeries } from "../types/chart-series.js";
import type { ChartType } from "../types/chart-type.js";

interface HitTestChartPointOptions {
  readonly type: ChartType;
  readonly series: readonly ChartSeries[];
  readonly width: number;
  readonly height: number;
  readonly pointerX: number;
  readonly pointerY: number;
}

// Non-finite values (NaN from a failed parse, Infinity) count as empty pie slices; one of them
// would otherwise turn the total, and with it every slice, into NaN.
function sliceValue(value: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

export function hitTestChartPoint(options: HitTestChartPointOptions): number | null {
  const { type, series, width, height, pointerX, pointerY } = options;
  if (series.length === 0 || type === "sparkline") {
    return null;
  }

  if (type === "pie" || type === "donut") {
    const firstSeries = series[0];
    if (firstSeries === undefined || firstSeries.data.length === 0) {
      return null;
    }
    const total = firstSeries.data.reduce((acc, pt) => acc + sliceValue(pt.value), 0);
    if (total <= 0) {
      return null;
    }

    const cx = width / 2;
    const cy = height / 2;
    const outerRadius = Math.max(12, Math.min(width, height) * 0.4);
    const innerRadius = type === "donut" ? outerRadius * 0.56 : 0;

    const dx = pointerX - cx;
    const dy = pointerY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < innerRadius || dist > outerRadius) {
      return null;
    }

    let relAngle = Math.atan2(dy, dx) + Math.PI / 2;
    if (relAngle < 0) {
      relAngle += Math.PI * 2;
    }

    let cursorAngle = 0;
    for (let i = 0; i < firstSeries.data.length; i += 1) {
      const pt = firstSeries.data[i];
      if (pt === undefined) {
        continue;
      }
      const sweep = (sliceValue(pt.value) / total) * Math.PI * 2;
      const nextAngle = cursorAngle + sweep;
      if (sweep > 0 && relAngle >= cursorAngle && relAngle <= nextAngle) {
        return i;
      }
      cursorAngle = nextAngle;
    }
    return firstSeries.data.length - 1;
  }

  const padX = 24;
  const padY = 16;
  const plotLeft = padX;
  const plotRight = Math.max(plotLeft + 10, width - padX);
  const plotTop = padY;
  const plotBottom = Math.max(plotTop + 10, height - padY);
  const plotWidth = plotRight - plotLeft;

  const allValues: number[] = [];
  let maxPointCount = 0;
  for (const s of series) {
    if (s.data.length > maxPointCount) {
      maxPointCount = s.data.length;
    }
    for (const pt of s.data) {
      allValues.push(pt.value);
    }
  }

  if (maxPointCount === 0) {
    return null;
  }

  if (type === "scatter") {
    const xValues: number[] = [];
    for (const s of series) {
      for (let i = 0; i < s.data.length; i += 1) {
        const pt = s.data[i];
        if (pt !== undefined) {
          xValues.push(pt.x ?? i);
        }
      }
    }
    const xScale = computeChartScales({ values: xValues, range: [plotLeft, plotRight] });
    const yScale = computeChartScales({
      values: allValues,
      range: [plotBottom, plotTop],
      includeZero: false,
    });

    let bestIndex: number | null = null;
    let bestDist = Number.POSITIVE_INFINITY;

    for (const s of series) {
      for (let i = 0; i < s.data.length; i += 1) {
        const pt = s.data[i];
        if (pt === undefined) {
          continue;
        }
        const cx = xScale.mapValue(pt.x ?? i);
        const cy = yScale.mapValue(pt.value);
        const dist = Math.hypot(pointerX - cx, pointerY - cy);
        if (dist < bestDist) {
          bestDist = dist;
          bestIndex = i;
        }
      }
    }

    return bestIndex;
  }

  if (type === "bar") {
    const rawIdx = Math.floor(((pointerX - plotLeft) / plotWidth) * maxPointCount);
    return Math.max(0, Math.min(maxPointCount - 1, rawIdx));
  }

  if (maxPointCount === 1) {
    return 0;
  }
  const rawIdx = Math.round(((pointerX - plotLeft) / plotWidth) * (maxPointCount - 1));
  return Math.max(0, Math.min(maxPointCount - 1, rawIdx));
}
