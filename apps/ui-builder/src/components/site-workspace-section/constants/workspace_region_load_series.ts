import type { WorkspaceChartSeries } from "../types/workspace_chart_series.ts";

export const workspaceRegionLoadSeries: readonly WorkspaceChartSeries[] = [
  {
    id: "nodes",
    label: "Edge Throughput (req/s)",
    data: [
      { label: "US-East", value: 76, x: 1 },
      { label: "EU-Central", value: 64, x: 2 },
      { label: "AP-East", value: 52, x: 3 },
      { label: "US-West", value: 49, x: 4 },
    ],
  },
];
