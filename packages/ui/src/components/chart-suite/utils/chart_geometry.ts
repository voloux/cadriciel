import { ChartScaleEngine } from "@voloux/ui/core";

import { chartSuiteDefaults } from "../constants/chart_suite_defaults.js";

import type { ChartMark } from "../types/chart_mark.js";
import type { ChartPlotArea } from "../types/chart_plot_area.js";
import type { ChartSeries } from "../types/chart_series.js";
import type { ChartType } from "../types/chart_type.js";

/** Tells where a chart draws its categories. The drawing, the axes, and the focus all go by it. */
export class ChartGeometry {
  static resolvePlot(type: ChartType, width: number, height: number): ChartPlotArea {
    const isSparkline = type === "sparkline";
    const insetX = isSparkline ? chartSuiteDefaults.sparklineInset : chartSuiteDefaults.plotInsetX;
    const insetY = isSparkline ? chartSuiteDefaults.sparklineInset : chartSuiteDefaults.plotInsetY;
    return {
      left: insetX,
      right: Math.max(insetX + 10, width - insetX),
      top: insetY,
      bottom: Math.max(insetY + 10, height - insetY),
    };
  }

  /** Series may have different lengths. The longest one decides how many categories there are. */
  static countCategories(series: readonly ChartSeries[]): number {
    return series.reduce((count, entry) => Math.max(count, entry.data.length), 0);
  }

  static resolveMarks(options: {
    readonly type: ChartType;
    readonly series: readonly ChartSeries[];
    readonly width: number;
    readonly height: number;
  }): readonly ChartMark[] {
    const { type, series, width, height } = options;
    switch (type) {
      case "sparkline": {
        return [];
      }
      case "pie":
      case "donut": {
        return ChartGeometry.#resolveSlices(options);
      }
      case "scatter": {
        return ChartGeometry.#resolveDots(series, ChartGeometry.resolvePlot(type, width, height));
      }
      default: {
        return ChartGeometry.#resolveColumns(options);
      }
    }
  }

  /** Bars stand in columns of the same width. The points of lines lie on the edges of the plot. */
  static #resolveColumns(options: {
    readonly type: ChartType;
    readonly series: readonly ChartSeries[];
    readonly width: number;
    readonly height: number;
  }): readonly ChartMark[] {
    const { type, series, width, height } = options;
    const plot = ChartGeometry.resolvePlot(type, width, height);
    const plotWidth = plot.right - plot.left;
    const count = ChartGeometry.countCategories(series);
    const isBar = type === "bar" || count === 1;
    const step = plotWidth / (isBar ? count : count - 1);
    const y = Math.round(height * 0.25);

    return Array.from({ length: count }, (_item, index) => {
      const x = plot.left + (isBar ? index + 0.5 : index) * step;
      const left = Math.max(0, x - step / 2);
      return { x, y, left, top: 0, width: Math.min(width, x + step / 2) - left, height };
    });
  }

  static #resolveDots(series: readonly ChartSeries[], plot: ChartPlotArea): readonly ChartMark[] {
    const points = series.flatMap((entry) =>
      entry.data.map((point, index) => ({ x: point.x ?? index, y: point.value })),
    );
    const scaleX = ChartScaleEngine.computeChartScales({
      values: points.map((point) => point.x),
      range: [plot.left, plot.right],
    });
    const scaleY = ChartScaleEngine.computeChartScales({
      values: points.map((point) => point.y),
      range: [plot.bottom, plot.top],
    });

    return Array.from({ length: ChartGeometry.countCategories(series) }, (_item, index) => {
      const point = series
        .map((entry) => entry.data[index])
        .find((candidate) => candidate !== undefined && Number.isFinite(candidate.value));
      const position = point?.x ?? index;
      return ChartGeometry.#placeAround(
        scaleX.mapValue(Number.isFinite(position) ? position : index),
        point === undefined ? (plot.top + plot.bottom) / 2 : scaleY.mapValue(point.value),
      );
    });
  }

  static #resolveSlices(options: {
    readonly type: ChartType;
    readonly series: readonly ChartSeries[];
    readonly width: number;
    readonly height: number;
  }): readonly ChartMark[] {
    const { type, series, width, height } = options;
    const values = (series[0]?.data ?? []).map(({ value }) =>
      Number.isFinite(value) ? Math.max(0, value) : 0,
    );
    const total = values.reduce((sum, value) => sum + value, 0);
    const radius = Math.max(12, Math.min(width, height) * 0.4) * (type === "donut" ? 0.78 : 0.62);
    let start = 0;
    return values.map((value) => {
      const share = total > 0 ? value / total : 0;
      // A single slice is the whole pie, whose middle is the best place to point at.
      const distance = share > 0.99 && type === "pie" ? 0 : radius;
      const angle = (start + share / 2) * Math.PI * 2 - Math.PI / 2;
      start += share;
      return ChartGeometry.#placeAround(
        width / 2 + distance * Math.cos(angle),
        height / 2 + distance * Math.sin(angle),
      );
    });
  }

  static #placeAround(x: number, y: number): ChartMark {
    const size = chartSuiteDefaults.markSize;
    return { x, y, left: x - size / 2, top: y - size / 2, width: size, height: size };
  }
}
