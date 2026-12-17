import type { ChartSeries } from "./chart_series.js";
import type { ChartType } from "./chart_type.js";

export interface ChartSuiteOptions {
  readonly type: ChartType;
  readonly series: readonly ChartSeries[];
  readonly explicitWidth?: number | undefined;
  readonly height: number;
  readonly reducedMotion: boolean;
  readonly isRtl: boolean;
  readonly scrubbingEnabled: boolean;
}
