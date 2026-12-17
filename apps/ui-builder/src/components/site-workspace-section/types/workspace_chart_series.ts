import type { ComponentProps } from "react";

import type { ChartSuite } from "@voloux/ui";

export type WorkspaceChartSeries = ComponentProps<typeof ChartSuite>["series"][number];
