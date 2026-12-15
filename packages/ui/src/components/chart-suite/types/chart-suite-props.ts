import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { ChartSeries } from "./chart-series.js";
import type { ChartType } from "./chart-type.js";

export interface ChartSuiteProps {
  readonly type: ChartType;
  readonly series: readonly ChartSeries[];
  readonly width?: number | undefined;
  readonly height?: number | undefined;
  readonly title?: string | undefined;
  readonly showLegend?: boolean | undefined;
  readonly showDataTableToggle?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
