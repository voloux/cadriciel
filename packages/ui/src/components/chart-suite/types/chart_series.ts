import type { ChartDataPoint } from "./chart_data_point.js";

export interface ChartSeries {
  readonly id: string;
  readonly label: string;
  readonly data: readonly ChartDataPoint[];
  readonly color?: string | undefined;
}
