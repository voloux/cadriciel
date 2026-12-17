import { ChartPathBuilder } from "./chart_path_builder.js";

import type { ChartSeries } from "../types/chart_series.js";
import type { ChartType } from "../types/chart_type.js";
import type { ChartVectorPath } from "../types/chart_vector_path.js";

export function buildChartPaths(options: {
  readonly type: ChartType;
  readonly series: readonly ChartSeries[];
  readonly palette: readonly string[];
  readonly width: number;
  readonly height: number;
  readonly gridColor: string;
  readonly crosshairColor: string;
  readonly sliceSeparatorColor?: string | undefined;
  readonly activeIndex: number | null;
  readonly mounted?: boolean | undefined;
  readonly reducedMotion?: boolean | undefined;
}): readonly ChartVectorPath[] {
  return ChartPathBuilder.build(options);
}
