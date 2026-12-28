import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  formatAnimatedStatValue,
  parseStatValue,
  StatCard,
  StatCardController,
  StatCardModel,
  StatCardStyleResolver,
} from "../../../../dist/components/stat-card/index.js";

function press(key: string): void {
  act(() => {
    document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  });
}

await describe("StatCard", async () => {
  await it("renders KPI metric, delta, baseline, sparkline VectorCanvas, and scrub point preview", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(StatCard, {
          label: "Monthly Revenue",
          value: "$48,200",
          delta: "+12.4%",
          baseline: "vs $42,880 last month",
          deltaTone: "success",
          sparklineData: [32, 36, 41, 39, 48],
          testId: "rev",
        }),
      ),
    );

    try {
      assert.ok(tree.getByTestId("rev-label").textContent.includes("Monthly Revenue"));
      assert.ok(tree.getByTestId("rev-value").textContent.includes("$48,200"));
      assert.ok(tree.getByTestId("rev-delta").textContent.includes("+12.4%"));
      assert.ok(tree.getByTestId("rev-baseline").textContent.includes("vs $42,880 last month"));

      const svg = tree.getByTestId("rev-sparkline-svg");
      assert.equal(svg.tagName.toLowerCase(), "svg");
      assert.equal(tree.container.querySelector('[data-testid="rev-scrub-value"]'), null);

      // Scrub to point index 2 (value 41)
      act(() => {
        tree.getByTestId("rev-point-2").click();
      });
      assert.ok(tree.getByTestId("rev-scrub-value").textContent.includes("41"));
    } finally {
      tree.unmount();
    }
  });

  await it("keeps sparkline keys out of the card press and orders points left-to-right in RTL", () => {
    let pressCount = 0;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { layout: { direction: "rtl" }, typographyScale: { tabularNumerals: false } } },
        createElement(StatCard, {
          label: "Sessions",
          value: "1,204",
          sparklineData: [3, 5, 4],
          testId: "sessions",
          onPress: () => {
            pressCount += 1;
          },
        }),
      ),
    );

    try {
      const card = tree.getByTestId("sessions-interactive");
      const point = tree.getByTestId("sessions-point-1");
      act(() => {
        point.click();
      });
      assert.equal(pressCount, 0);
      act(() => {
        card.click();
      });
      assert.equal(pressCount, 1);
      act(() => {
        tree.getByTestId("sessions-value").click();
      });
      assert.equal(pressCount, 2);

      // The button lies next to the points and announces the label together with the value.
      assert.equal(card.tagName, "BUTTON");
      assert.equal(card.contains(point), false);
      assert.equal(card.getAttribute("aria-label"), "Sessions: 1,204");

      // The chart is drawn LTR, so its hit targets must not mirror with the page.
      assert.equal(point.parentElement?.getAttribute("dir"), "ltr");
      // typographyScale.tabularNumerals: false is honoured by the headline value.
      assert.equal(tree.getByTestId("sessions-value").style.fontVariantNumeric, "");
    } finally {
      tree.unmount();
    }
  });

  await it("has the focus after a click, but is not pressed by selecting its text", () => {
    let presses = 0;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(StatCard, {
          label: "Sessions",
          testId: "sessions",
          value: "1,204",
          onPress: () => {
            presses += 1;
          },
        }),
      ),
    );
    /** Presses the value, selects something with the mouse or not, and releases it there. */
    const clickValue = (distance: number): void => {
      const value = tree.getByTestId("sessions-value");
      const init = { bubbles: true, detail: 1 };
      act(() => {
        value.dispatchEvent(new PointerEvent("pointerdown", { ...init, clientX: 10 }));
        if (distance > 0) {
          value.ownerDocument.getSelection()?.selectAllChildren(value);
        }
        value.dispatchEvent(new MouseEvent("click", { ...init, clientX: 10 + distance }));
      });
    };

    try {
      clickValue(60);
      assert.equal(presses, 0);
      clickValue(0);
      assert.equal(presses, 1);
      assert.equal(
        document.activeElement?.getAttribute("data-testid"),
        "sessions-interactive",
        "its button has the focus",
      );
    } finally {
      tree.unmount();
    }
  });

  await it("enters the sparkline with one Tab stop and moves along it with the arrow keys", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(StatCard, {
          label: "Sessions",
          sparklineData: [3, 5, 4],
          testId: "sessions",
          value: 4,
        }),
      ),
    );
    const tabStops = (): string[] =>
      [...tree.container.querySelectorAll('button[tabindex="0"]')].map(
        (stop) => stop.getAttribute("data-testid") ?? "",
      );

    try {
      assert.deepEqual(tabStops(), ["sessions-point-2"]);
      act(() => {
        tree.getByTestId("sessions-point-2").focus();
      });
      press("ArrowLeft");
      assert.equal(document.activeElement, tree.getByTestId("sessions-point-1"));
      assert.equal(tree.getByTestId("sessions-scrub-value").textContent, "5");
      press("Home");
      press("ArrowLeft");
      assert.deepEqual(tabStops(), ["sessions-point-0"]);
      press("End");
      assert.equal(document.activeElement, tree.getByTestId("sessions-point-2"));
    } finally {
      tree.unmount();
    }
  });

  await it("shows every value exactly as given, however its number is written", () => {
    const withCommas = ["12,5 %", "12,50 €", "3,4", "0,125", "1,23,456", "12, 13", "1.234,56 €"];
    const others = [
      "$48,200",
      "1,234.50",
      "99.90%",
      "007",
      "-0",
      "0:45",
      "+12",
      "9007199254740993",
    ];
    for (const value of [...withCommas, ...others]) {
      const html = DomTestController.renderSsr(
        createElement(
          VolouxProvider,
          null,
          createElement(StatCard, { label: "L", testId: "raw", value }),
        ),
      );
      const shown = /data-testid="raw-value"[^>]*>([^<]*)</u.exec(html)?.[1];
      assert.equal(shown, value);
    }
    for (const value of [0, -5, 1.5, 1e-7, 1.5e-7, 1e21, 1_234_567.891, Number.NaN]) {
      const parsed = parseStatValue(value);
      assert.equal(formatAnimatedStatValue(parsed, parsed.target), String(value));
    }
  });

  await it("counts numbers with a decimal comma in their own notation", () => {
    const parsed = parseStatValue("12,5 %");
    assert.equal(parsed.isNumeric, true);
    assert.equal(parsed.target, 12.5);
    assert.equal(formatAnimatedStatValue(parsed, 11.04), "11,0 %");
    assert.equal(parseStatValue("48,200").target, 48_200);
    assert.equal(parseStatValue("007").isNumeric, false);
  });

  await it("points the arrow of the delta the way its sign says, in every notation", () => {
    const { resolveDeltaTrendIcon } = StatCardStyleResolver;
    for (const delta of ["-5 %", "\u22125 %", "\u200E-5%", "\u200E\u22125%", " -5"]) {
      assert.equal(resolveDeltaTrendIcon(delta, "neutral"), "graph-down-arrow");
      // Fewer cancellations are good news, and still fewer.
      assert.equal(resolveDeltaTrendIcon(delta, "success"), "graph-down-arrow");
    }
    assert.equal(resolveDeltaTrendIcon("+5 %", "danger"), "graph-up-arrow");
    assert.equal(resolveDeltaTrendIcon("\u061C+5%", "neutral"), "graph-up-arrow");
    assert.equal(resolveDeltaTrendIcon("On track", "success"), "graph-up-arrow");
    assert.equal(resolveDeltaTrendIcon("Late", "danger"), "graph-down-arrow");
    assert.equal(resolveDeltaTrendIcon("0.0%", "neutral"), null);
  });

  await it("renders cleanly in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(StatCard, {
          label: "Active Users",
          value: 1420,
          delta: "+4.2%",
          sparklineData: [10, 20, 30],
        }),
      ),
    );
    assert.ok(html.includes("Active Users"));
    assert.ok(html.includes("1420"));
    assert.ok(html.includes("<svg"));
  });

  await it("honors config.defaults.card emphasis, tier, and radius", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "elevated",
            geometry: { spacingUnit: 4, radiusBase: 8 },
            defaults: { card: { emphasis: "glass", tier: "recessed", radius: "sm" } },
          },
        },
        createElement(StatCard, { label: "Uptime", value: "99.98%", testId: "kpi" }),
      ),
    );

    try {
      const surface = tree.getByTestId("kpi").querySelector("[data-vx-emphasis]");
      assert.ok(surface !== null);
      assert.equal(surface.getAttribute("data-vx-emphasis"), "glass");
      assert.equal(surface.getAttribute("data-vx-surface"), "recessed");
      assert.equal(surface.getAttribute("data-vx-radius"), "6");
    } finally {
      tree.unmount();
    }
  });

  await it("manages sparkline width, scrubbing, and focus via StatCardModel and StatCardController", () => {
    const model = new StatCardModel({ initialWidth: 160, initialDrawn: false });
    const controller = new StatCardController(model);
    let pressed = 0;

    controller.handleSparklineMeasure({ x: 0, y: 0, width: 240, height: 44 });
    assert.equal(controller.getState().sparklineWidth, 240);

    controller.markSparklineDrawn();
    assert.equal(controller.getState().sparklineDrawn, true);

    controller.setHoveredPointIndex(3);
    assert.equal(controller.getState().hoveredPointIndex, 3);
    controller.handleLeaveSparkline();
    assert.equal(controller.getState().hoveredPointIndex, null);

    assert.equal(
      controller.handleCardPress(() => {
        pressed += 1;
      }),
      true,
    );
    assert.equal(pressed, 1);
  });
});
