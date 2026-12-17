import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Grid,
  GridController,
  GridModel,
  GridStyleResolver,
} from "../../../../dist/components/grid/index.js";

await describe("Grid", async () => {
  await it("renders a 2D CSS grid with numeric columns and token gaps", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          Grid,
          { columns: 3, gap: "4", align: "center", justify: "stretch", testId: "basic-grid" },
          createElement("div", { key: "1" }, "1"),
          createElement("div", { key: "2" }, "2"),
          createElement("div", { key: "3" }, "3"),
        ),
      ),
    );

    try {
      const el = view.getByTestId("basic-grid");
      assert.equal(el.style.display, "grid");
      assert.equal(el.style.gridTemplateColumns, "repeat(3, minmax(0, 1fr))");
      assert.equal(el.style.alignItems, "center");
      assert.equal(el.style.justifyItems, "stretch");
      assert.ok(el.style.gap.length > 0);
    } finally {
      view.unmount();
    }
  });

  await it("supports responsive minColumnWidth and separate rowGap/columnGap", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          Grid,
          { minColumnWidth: 240, rowGap: "6", columnGap: "2", testId: "auto-grid" },
          createElement("div", { key: "1" }, "Card"),
        ),
      ),
    );

    try {
      const el = view.getByTestId("auto-grid");
      assert.equal(el.style.gridTemplateColumns, "repeat(auto-fit, minmax(min(100%, 240px), 1fr))");
      assert.ok(el.style.rowGap.length > 0);
      assert.ok(el.style.columnGap.length > 0);
    } finally {
      view.unmount();
    }
  });

  await it("updates GridModel and GridController state for reduced motion", () => {
    const model = new GridModel();
    const controller = new GridController(model);

    assert.equal(controller.getState().ready, true);
    assert.equal(controller.getState().reducedMotion, false);

    controller.syncOptions({
      systemReducedMotion: false,
      configReducedMotion: "instant",
      durationScale: 1,
    });

    assert.equal(controller.getState().reducedMotion, true);
    assert.equal(typeof GridStyleResolver.resolve, "function");
  });
});
