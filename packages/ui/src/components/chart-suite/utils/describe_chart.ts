import { chartSuiteDefaults } from "../constants/chart_suite_defaults.js";

import type { ChartSeries } from "../types/chart_series.js";
import type { ChartType } from "../types/chart_type.js";

/** What people who cannot see the drawing get to know about it. */
export function describeChart(
  type: ChartType,
  series: readonly ChartSeries[],
  formatValue: (value: number) => string,
): string {
  const parts = series.slice(0, chartSuiteDefaults.summarySeriesLimit).map((entry) => {
    const finite = entry.data.map((point) => point.value).filter((value) => Number.isFinite(value));
    const first = finite[0];
    const last = finite.at(-1);
    return first === undefined || last === undefined
      ? `${entry.label}: no data`
      : `${entry.label}: ${String(finite.length)} points, from ${formatValue(first)} to ${formatValue(last)}, lowest ${formatValue(Math.min(...finite))}, highest ${formatValue(Math.max(...finite))}`;
  });
  if (series.length > chartSuiteDefaults.summarySeriesLimit) {
    parts.push(`and ${String(series.length - chartSuiteDefaults.summarySeriesLimit)} more series`);
  }
  const heading = `${type} chart`;
  return parts.length > 0 ? `${heading}. ${parts.join(". ")}` : `${heading}, no data`;
}
