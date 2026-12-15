import type { ChartDataPoint } from "./chart-data-point.js";

export interface ChartSeries {
  readonly id: string;
  readonly label: string;
  readonly data: readonly ChartDataPoint[];
  readonly color?: string | undefined;
}
