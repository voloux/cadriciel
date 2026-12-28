import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxI18nProvider } from "@voloux/ui/i18n";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  ChartSuite,
  ChartSuiteController,
  ChartSuiteModel,
  ChartSuiteStyleResolver,
} from "../../../../dist/components/chart-suite/index.js";
import { ChartAxisLayout } from "../../../../dist/components/chart-suite/utils/chart_axis_layout.js";
import { ChartGeometry } from "../../../../dist/components/chart-suite/utils/chart_geometry.js";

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

/** A press at the given place of a stage that is 300 wide and 200 high. */
const pointerAt = (
  clientX: number,
  clientY: number,
): Parameters<ChartSuiteController["handleStagePointerDown"]>[0] => ({
  clientX,
  clientY,
  currentTarget: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 300, height: 200 }) },
});

const createChart = (
  options: Pick<NonNullable<ConstructorParameters<typeof ChartSuiteModel>[0]>, "type" | "series">,
): ChartSuiteController =>
  new ChartSuiteController({
    ...options,
    explicitWidth: 300,
    height: 200,
    reducedMotion: true,
    scrubbingEnabled: true,
  });

/** The middle of every label of the horizontal axis, by its text. */
const readLabels = (axis: HTMLElement): ReadonlyMap<string, number> => {
  let end = 0;
  return new Map(
    [...axis.querySelectorAll<HTMLElement>(":scope > *")].map((label) => {
      const start =
        end + (label.style.marginLeft === "" ? 0 : Number.parseFloat(label.style.marginLeft));
      const width = Number.parseFloat(label.style.width);
      end = start + width;
      return [label.textContent, Math.round(start + width / 2)];
    }),
  );
};

/** Lays out the labels of an axis that is 348 wide. */
const layOutLabels = (
  labels: readonly string[],
  type: "bar" | "line" | "scatter",
  xs?: readonly number[],
): ReturnType<typeof ChartAxisLayout.resolveLabels> =>
  ChartAxisLayout.resolveLabels({
    labels,
    marks: ChartGeometry.resolveMarks({
      type,
      series: [
        {
          id: "a",
          label: "A",
          data: labels.map((name, i) => ({ label: name, value: i, x: xs?.[i] })),
        },
      ],
      width: 348,
      height: 200,
    }),
    width: 348,
    fontSize: 10,
    isUneven: type === "scatter",
  });

const readMiddles = (labels: ReturnType<typeof layOutLabels>): readonly number[] => {
  let end = 0;
  return labels.map((entry) => {
    const start = end + entry.offset;
    end = start + entry.width;
    return Math.round(start + entry.width / 2);
  });
};

const renderSales = (
  locale: string,
  formatValue?: (value: number) => string,
): ReturnType<typeof DomTestController.renderWeb> =>
  DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: { preset: "elevated" } },
      createElement(
        VolouxI18nProvider,
        { locale },
        createElement(ChartSuite, {
          type: "bar",
          series: [
            {
              id: "sales",
              label: "Sales",
              data: [
                { label: "Q1", value: 42_000 },
                { label: "Q2", value: 0.1 + 0.2 },
                { label: "Q3", value: 86_000 },
              ],
            },
          ],
          width: 360,
          testId: "money",
          ...(formatValue === undefined ? {} : { formatValue }),
        }),
      ),
    ),
  );

const readAxis = (view: ReturnType<typeof renderSales>): ReadonlyArray<string | null> =>
  [...view.getByTestId("money-y-axis").children].map((tick) => tick.textContent);

await describe("ChartSuite", async () => {
  await it("renders SVG paths, toggles legend series, shows crosshair tooltip, and switches to accessible data table", () => {
    const view = DomTestController.renderWeb(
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

      act(() => {
        view.getByTestId("perf-chart-slice-1").click();
      });
      const tooltip = view.getByTestId("perf-chart-tooltip");
      assert.ok(tooltip.textContent.includes("Feb"));
      assert.ok(tooltip.textContent.includes("Revenue: 180"));

      const costLegend = view.getByTestId("perf-chart-legend-cost");
      assert.equal(costLegend.getAttribute("aria-pressed"), "true");
      act(() => {
        costLegend.click();
      });
      assert.equal(costLegend.getAttribute("aria-pressed"), "false");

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
      const html = DomTestController.renderSsr(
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

  await it("keeps the width of a sparkline next to text, but stays inside its container", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ChartSuite, {
          type: "sparkline",
          series: SAMPLE_SERIES,
          width: 120,
          height: 32,
          testId: "spark",
        }),
      ),
    );
    try {
      const { style } = view.getByTestId("spark");
      assert.deepEqual([style.width, style.maxWidth, style.flexShrink], ["120px", "100%", "0"]);
    } finally {
      view.unmount();
    }
  });

  await it("renders donut chart, Y/X axis labels, and responsive stage when width is omitted", () => {
    const donutView = DomTestController.renderWeb(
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

    const barView = DomTestController.renderWeb(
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
      const view = DomTestController.renderWeb(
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
          const lineD = paths.at(-1)?.getAttribute("d") ?? "";
          assert.equal(lineD.split("M").length - 1, 2);
        }
      } finally {
        view.unmount();
      }
    }

    const single = DomTestController.renderWeb(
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
    const view = DomTestController.renderWeb(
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

      // The categories are one Tab stop. Arrow keys take focus along, so each value is announced.
      const slice = (index: number): HTMLElement =>
        view.getByTestId(`named-slice-${String(index)}`);
      const stops = view
        .getByTestId("named-stage")
        .querySelectorAll('[tabindex="0"], button:not([tabindex])');
      assert.deepEqual([...stops], [slice(0)]);
      act(() => {
        slice(0).focus();
      });
      act(() => {
        slice(0).dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      assert.equal(document.activeElement, slice(1));
      assert.ok(view.getByTestId("named-tooltip").textContent.includes("Feb"));

      // Leaving the chart closes the tooltip.
      act(() => {
        slice(1).blur();
      });
      assert.equal(slice(1).tabIndex, 0);
      assert.equal(
        view.container.querySelector<HTMLElement>('[data-testid="named-tooltip"]')?.style.opacity ??
          "0",
        "0",
      );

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

    const view = DomTestController.renderWeb(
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
      // The drawing starts at the left in every language, and its parts and labels go along.
      const axis = view.getByTestId("rtl-chart-x-axis");
      assert.equal(axis.getAttribute("dir"), "ltr");
      assert.deepEqual([...readLabels(axis).keys()], ["Jan", "Feb", "Mar", "Apr"]);
      assert.deepEqual(
        [0, 1, 2, 3].map((index) =>
          Number.parseFloat(view.getByTestId(`rtl-chart-slice-${String(index)}`).style.left),
        ),
        [24, 112, 200, 288],
      );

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

  await it("picks the mark that is under the pointer, not the part of the stage", () => {
    const donut = createChart({
      type: "donut",
      series: [
        {
          id: "mix",
          label: "Mix",
          data: [
            { label: "A", value: 40 },
            { label: "B", value: 30 },
            { label: "C", value: 20 },
            { label: "D", value: 10 },
          ],
        },
      ],
    });
    const noCallbacks = {};
    for (const [index, mark] of donut.getState().marks.entries()) {
      donut.handleStagePointerDown(pointerAt(mark.x, mark.y), noCallbacks);
      assert.equal(donut.getPressedIndex(), index);
      donut.handleStagePointerEnd(pointerAt(mark.x, mark.y), noCallbacks);
      // Parts of neighbors overlap. The one on top gets the click, but the mark counts.
      donut.handleCategoryPress(3 - index);
      assert.equal(donut.getState().hoveredIndex, index);
    }

    // A tap beside a part keeps the tooltip after the finger is gone, a press on nothing closes it.
    const first = donut.getState().marks[0];
    assert.ok(first !== undefined);
    donut.handleStagePointerDown(pointerAt(first.x, first.y), noCallbacks);
    donut.handleStagePointerEnd(pointerAt(first.x, first.y), noCallbacks);
    donut.handleStagePointerLeave();
    assert.equal(donut.getState().hoveredIndex, null);
    donut.handleStageClick();
    assert.equal(donut.getState().hoveredIndex, 0);
    donut.handleStagePointerDown(pointerAt(150, 100), noCallbacks);
    donut.handleStagePointerEnd(pointerAt(150, 100), noCallbacks);
    donut.handleStageClick();
    assert.equal(donut.getState().hoveredIndex, null);

    // Assistive technology presses a part without a pointer.
    donut.handleCategoryPress(2);
    assert.equal(donut.getState().hoveredIndex, 2);
    donut.handleStagePointerLeave();
    assert.equal(donut.getState().hoveredIndex, null);

    // React Native presses a part first, and then the finger leaves the chart.
    donut.handleStagePointerDown(pointerAt(first.x, first.y), noCallbacks);
    donut.handleCategoryPress(0);
    donut.handleStagePointerEnd(pointerAt(first.x, first.y), noCallbacks);
    donut.handleStagePointerLeave();
    assert.equal(donut.getState().hoveredIndex, 0);
    donut.handleStagePointerLeave();
    assert.equal(donut.getState().hoveredIndex, null);
  });

  await it("puts labels under their marks and leaves out those without room", () => {
    const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
    assert.deepEqual(readMiddles(layOutLabels(names, "line")), [24, 84, 144, 204, 264, 324]);
    assert.deepEqual(readMiddles(layOutLabels(names, "bar")), [49, 99, 149, 199, 249, 299]);
    // Points of a scatter chart lie where their values are.
    assert.deepEqual(
      readMiddles(layOutLabels(["v1", "v2", "v5", "v9"], "scatter", [0, 2, 5, 10])),
      [24, 84, 174, 324],
    );

    const days = Array.from({ length: 24 }, (_item, index) => `Day ${String(index + 1)}`);
    const shownDays = layOutLabels(days, "bar").map((entry) => entry.text);
    assert.deepEqual(shownDays.slice(0, 3), ["Day 1", "Day 5", "Day 9"]);
    assert.equal(layOutLabels(["v1", "v2", "v3"], "scatter", [0, 0.1, 10]).length, 2);

    // A long first name starts at the edge of the chart, and names never leave the chart.
    const regions = layOutLabels(["Northern Europe", "Q2", "Q3", "Q4", "Southern Europe"], "line");
    assert.deepEqual([regions[0]?.align, regions[0]?.offset], ["left", 0]);
    assert.equal(regions.at(-1)?.align, "right");
    const reach = regions.reduce((sum, entry) => sum + entry.offset + entry.width, 0);
    assert.ok(reach <= 348);
  });

  await it("writes values the way the app does, on the axis, in the tooltip, and in the table", () => {
    const german = renderSales("de-DE");
    try {
      assert.deepEqual(readAxis(german), ["100.000", "50.000", "0"]);
      // No digits that only computers make up.
      assert.equal(german.getByTestId("money-slice-1").getAttribute("aria-label"), "Q2: Sales 0,3");
    } finally {
      german.unmount();
    }

    const dollars = renderSales("en-US", (value) => `$${String(Math.round(value / 1000))}K`);
    try {
      assert.deepEqual(readAxis(dollars), ["$100K", "$50K", "$0K"]);
      act(() => {
        dollars.getByTestId("money-slice-2").click();
      });
      assert.ok(dollars.getByTestId("money-tooltip").textContent.includes("Sales: $86K"));
      assert.match(
        dollars.getByTestId("money-canvas").getAttribute("aria-label") ?? "",
        /from \$42K to \$86K/u,
      );
      act(() => {
        dollars.getByTestId("money-table-toggle").click();
      });
      assert.ok(dollars.getByTestId("money-data-table").textContent.includes("$42K"));
    } finally {
      dollars.unmount();
    }
  });

  await it("keeps the axis labels apart and the drawing inside the room there is", () => {
    const ticks = [0, 1, 2, 3, 4].map((index) => ({ value: 4 - index, y: 16 + index * 7 }));
    assert.deepEqual(
      ChartAxisLayout.pickTicks(ticks, 12).map((tick) => tick.value),
      [4, 2, 0],
    );
    assert.equal(ChartAxisLayout.pickTicks(ticks, 4).length, 5);

    // Wide labels, or a narrow page, leave less than the app has asked for.
    const chart = createChart({ type: "line", series: SAMPLE_SERIES });
    assert.equal(chart.getState().effectiveWidth, 300);
    chart.handleStageMeasure({ x: 0, y: 0, width: 260, height: 200 });
    assert.equal(chart.getState().effectiveWidth, 260);
    chart.handleStageMeasure({ x: 0, y: 0, width: 420, height: 200 });
    assert.equal(chart.getState().effectiveWidth, 300);

    // The tooltip goes by its own size, which grows with the text.
    chart.activateCategoryByIndex(3);
    chart.handleTooltipMeasure({ x: 0, y: 0, width: 240, height: 80 });
    const { tooltipLeft } = chart.getState();
    assert.ok(tooltipLeft >= 0 && tooltipLeft + 240 <= 300);
  });

  await it("names every category when the series have different lengths", () => {
    const [short, long] = [SAMPLE_SERIES[0], SAMPLE_SERIES[1]];
    assert.ok(short !== undefined && long !== undefined);
    const chart = createChart({
      type: "line",
      series: [{ ...short, data: short.data.slice(0, 2) }, long],
    });
    assert.deepEqual(chart.getState().categories, ["Jan", "Feb", "Mar", "Apr"]);
    assert.equal(chart.getState().marks.length, 4);
  });

  await it("manages scales, series visibility, and table view via ChartSuiteModel and ChartSuiteController", () => {
    const model = new ChartSuiteModel({
      type: "bar",
      series: SAMPLE_SERIES,
      height: 200,
      reducedMotion: false,
      scrubbingEnabled: true,
    });
    const controller = new ChartSuiteController(model);
    assert.equal(controller.getState().visibleSeries.length, 2);
    assert.ok(controller.getState().yTicks.length > 0);
    controller.toggleSeries("cost");
    assert.equal(controller.getState().visibleSeries.length, 1);
    controller.toggleTable();
    assert.equal(controller.getState().showTable, true);
    assert.equal(typeof ChartSuiteStyleResolver.resolve, "function");
  });
});
