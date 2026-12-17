import type { WorkspaceChartSeries } from "../types/workspace_chart_series.ts";

export const workspaceRevenueSeries: readonly WorkspaceChartSeries[] = [
  {
    id: "mrr",
    label: "Recurring Revenue ($k)",
    data: [
      { label: "Jul", value: 128, x: 1 },
      { label: "Aug", value: 142, x: 2 },
      { label: "Sep", value: 156, x: 3 },
      { label: "Oct", value: 169, x: 4 },
      { label: "Nov", value: 184, x: 5 },
      { label: "Dec", value: 204, x: 6 },
    ],
  },
  {
    id: "active-seats",
    label: "Active Seats (k)",
    data: [
      { label: "Jul", value: 84, x: 1 },
      { label: "Aug", value: 93, x: 2 },
      { label: "Sep", value: 105, x: 3 },
      { label: "Oct", value: 118, x: 4 },
      { label: "Nov", value: 132, x: 5 },
      { label: "Dec", value: 149, x: 6 },
    ],
  },
];
