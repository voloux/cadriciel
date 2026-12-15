import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { ChartSuite } from "../../../../dist/components/chart-suite/index.js";

const SAMPLE_SERIES = [
  {
    id: "rev",
    label: "Revenue",
    data: [
      { label: "Jan", value: 120 },
      { label: "Feb", value: 180 },
      { label: "Mar", value: 150 },
      { label: "Apr", value: 240 },
    ],
  },
  {
    id: "cost",
    label: "Cost",
    data: [
      { label: "Jan", value: 80 },
      { label: "Feb", value: 95 },
      { label: "Mar", value: 90 },
      { label: "Apr", value: 110 },
    ],
  },
];

await describe("ChartSuite", async () => {
  await it("renders SVG paths, toggles legend series, shows crosshair tooltip, and switches to accessible data table", () => {
    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ChartSuite, {
          type: "line",
          title: "Quarterly Performance",
          series: SAMPLE_SERIES,
          width: 360,
          height: 200,
          testId: "perf-chart",
        }),
      ),
    );

    try {
      const svg = view.getByTestId("perf-chart-canvas");
      assert.ok(svg.querySelectorAll("path").length > 0);

      // Activate crosshair tooltip on second category ("Feb")
      act(() => {
        view.getByTestId("perf-chart-slice-1").click();
      });
      const tooltip = view.getByTestId("perf-chart-tooltip");
      assert.ok(tooltip.textContent.includes("Feb"));
      assert.ok(tooltip.textContent.includes("Revenue: 180"));

      // Toggle legend series off
      const costLegend = view.getByTestId("perf-chart-legend-cost");
      assert.equal(costLegend.getAttribute("aria-pressed"), "true");
      act(() => {
        costLegend.click();
      });
      assert.equal(costLegend.getAttribute("aria-pressed"), "false");

      // Toggle accessible data table
      act(() => {
        view.getByTestId("perf-chart-table-toggle").click();
      });
      const table = view.getByTestId("perf-chart-data-table");
      assert.equal(table.getAttribute("role"), "table");
      assert.ok(table.textContent.includes("240"));
    } finally {
      view.unmount();
    }
  });

  await it("renders area, bar, pie, scatter, and sparkline variants in SSR", () => {
    const types = ["area", "bar", "pie", "scatter", "sparkline"] as const;
    for (const chartType of types) {
      const html = renderSsr(
        createElement(
          VolouxProvider,
          { config: { preset: "soft" } },
          createElement(ChartSuite, { type: chartType, series: SAMPLE_SERIES }),
        ),
      );
      assert.ok(html.includes("<svg"));
      assert.ok(html.includes("<path"));
    }
  });

  await it("renders donut chart, Y/X axis labels, and responsive stage when width is omitted", () => {
    const donutView = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ChartSuite, {
          type: "donut",
          title: "Market Share",
          series: SAMPLE_SERIES,
          testId: "donut-chart",
        }),
      ),
    );

    try {
      const donutSvg = donutView.getByTestId("donut-chart-canvas");
      assert.equal(donutSvg.querySelectorAll("path").length, 4);
      assert.equal(donutSvg.getAttribute("width"), "360");
    } finally {
      donutView.unmount();
    }

    const barView = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ChartSuite, {
          type: "bar",
          title: "Responsive Revenue",
          series: SAMPLE_SERIES,
          testId: "resp-chart",
        }),
      ),
    );

    try {
      const stage = barView.getByTestId("resp-chart-stage");
      assert.ok(stage.querySelector("svg") !== null);
      const yAxis = barView.getByTestId("resp-chart-y-axis");
      assert.ok(yAxis.textContent.includes("0"));
      const xAxis = barView.getByTestId("resp-chart-x-axis");
      assert.ok(xAxis.textContent.includes("Jan"));
      assert.ok(xAxis.textContent.includes("Apr"));
    } finally {
      barView.unmount();
    }
  });
});
