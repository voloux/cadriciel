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

  await it("draws gaps for non-finite values and a visible mark for a single point", () => {
    const gapSeries = [
      {
        id: "gap",
        label: "Signups",
        data: [
          { label: "Mon", value: 10 },
          { label: "Tue", value: Number.NaN },
          { label: "Wed", value: 30 },
          { label: "Thu", value: 40 },
          { label: "Fri", value: Number.POSITIVE_INFINITY },
        ],
      },
    ];
    const types = ["line", "area", "bar", "scatter", "pie", "donut", "sparkline"] as const;

    for (const chartType of types) {
      const view = renderWeb(
        createElement(
          VolouxProvider,
          { config: { preset: "elevated" } },
          createElement(ChartSuite, {
            type: chartType,
            series: gapSeries,
            width: 300,
            testId: "gap-chart",
          }),
        ),
      );
      try {
        const paths = [...view.getByTestId("gap-chart-canvas").querySelectorAll("path")];
        assert.ok(paths.length > 0, chartType);
        for (const path of paths) {
          const d = path.getAttribute("d") ?? "";
          assert.ok(!d.includes("NaN") && !d.includes("Infinity"), `${chartType}: ${d}`);
        }
        if (chartType === "line") {
          // Mon stands alone, Wed-Thu form a second run: two subpaths, the lone point as a dot.
          const lineD = paths.at(-1)?.getAttribute("d") ?? "";
          assert.equal(lineD.split("M").length - 1, 2);
        }
      } finally {
        view.unmount();
      }
    }

    const single = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ChartSuite, {
          type: "line",
          series: [{ id: "one", label: "Only", data: [{ label: "Now", value: 5 }] }],
          width: 300,
          testId: "single-chart",
        }),
      ),
    );
    try {
      const line = [...single.getByTestId("single-chart-canvas").querySelectorAll("path")].at(-1);
      assert.match(line?.getAttribute("d") ?? "", /^M (\S+) (\S+) L \1 \2$/u);
    } finally {
      single.unmount();
    }
  });

  await it("names data points with their values, keys pie slices by category, and summarises the drawing", () => {
    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ChartSuite, {
          type: "line",
          series: SAMPLE_SERIES,
          width: 360,
          testId: "named",
        }),
        createElement(ChartSuite, {
          type: "pie",
          series: SAMPLE_SERIES,
          width: 360,
          testId: "pie",
        }),
        createElement(ChartSuite, { type: "sparkline", series: SAMPLE_SERIES, testId: "spark" }),
      ),
    );

    try {
      assert.equal(
        view.getByTestId("named-slice-1").getAttribute("aria-label"),
        "Feb: Revenue 180, Cost 95",
      );
      assert.equal(view.getByTestId("named-stage").getAttribute("role"), "group");

      // A pie draws the first series only; its key is the categories, not the series list.
      assert.equal(view.getByTestId("pie-slice-1").getAttribute("aria-label"), "Feb: Revenue 180");
      assert.equal(view.getByTestId("pie-legend-slice-3").textContent, "Apr");
      assert.equal(view.container.querySelector('[data-testid="pie-legend-cost"]'), null);

      assert.equal(view.getByTestId("spark").getAttribute("role"), "group");
      const sparkLabel = view.getByTestId("spark-canvas").getAttribute("aria-label") ?? "";
      assert.ok(sparkLabel.includes("Revenue: 4 points, from 120 to 240"));
    } finally {
      view.unmount();
    }
  });

  await it("keeps hit targets and axis labels in plot order in RTL and reports the final brush range", () => {
    const ranges: Array<readonly [number, number]> = [];

    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", layout: { direction: "rtl" } } },
        createElement(ChartSuite, {
          type: "bar",
          series: SAMPLE_SERIES,
          width: 400,
          height: 200,
          onBrushChange: (range: readonly [number, number]) => {
            ranges.push(range);
          },
          testId: "rtl-chart",
        }),
      ),
    );

    try {
      const stage = view.getByTestId("rtl-chart-stage");
      assert.equal(view.getByTestId("rtl-chart-x-axis").style.flexDirection, "row-reverse");
      assert.equal(
        view.getByTestId("rtl-chart-slice-0").parentElement?.style.flexDirection,
        "row-reverse",
      );

      // ArrowRight always advances along the (left-to-right) plot.
      act(() => {
        stage.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      assert.ok(view.getByTestId("rtl-chart-tooltip").textContent.includes("Jan"));
      act(() => {
        stage.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      assert.ok(view.getByTestId("rtl-chart-tooltip").textContent.includes("Feb"));

      const rect = {
        left: 0,
        top: 0,
        right: 400,
        bottom: 200,
        width: 400,
        height: 200,
        x: 0,
        y: 0,
      };
      Object.defineProperty(stage, "getBoundingClientRect", {
        configurable: true,
        value: () => ({ ...rect, toJSON: () => rect }),
      });
      // Down on the first group, one move to the last, up - all inside a single batch, so the
      // handlers never see the re-rendered brush state.
      act(() => {
        stage.dispatchEvent(
          new MouseEvent("pointerdown", { bubbles: true, clientX: 40, clientY: 100 }),
        );
        stage.dispatchEvent(
          new MouseEvent("pointermove", { bubbles: true, clientX: 360, clientY: 100 }),
        );
        stage.dispatchEvent(
          new MouseEvent("pointerup", { bubbles: true, clientX: 360, clientY: 100 }),
        );
      });
      assert.deepEqual(ranges, [[0, 3]]);
    } finally {
      view.unmount();
    }
  });
});
