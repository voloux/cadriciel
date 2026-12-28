import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  buildRingArcPath,
  ProgressRing,
  ProgressRingController,
  ProgressRingModel,
} from "../../../../dist/components/progress-ring/index.js";

await describe("ProgressRing", async () => {
  await it("renders VectorCanvas SVG paths with progressbar semantics and centered label", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ProgressRing, {
          testId: "ring",
          value: 75,
          size: 64,
          strokeWidth: 6,
          showLabel: true,
        }),
      ),
    );

    try {
      const ring = view.getByTestId("ring");
      assert.equal(ring.getAttribute("role"), "progressbar");
      assert.equal(ring.getAttribute("aria-valuenow"), "75");
      assert.equal(view.getByTestId("ring-label").textContent, "75%");
      const svg = view.getByTestId("ring-svg");
      assert.equal(svg.tagName.toLowerCase(), "svg");
      assert.equal(svg.querySelectorAll("path").length, 2);
      assert.notEqual(svg.querySelectorAll("path")[1]?.getAttribute("stroke-linecap"), "butt");
    } finally {
      view.unmount();
    }
  });

  await it("draws no cap dot for an empty ring", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ProgressRing, { testId: "empty-ring", value: 0 }),
      ),
    );

    try {
      const paths = view.getByTestId("empty-ring-svg").querySelectorAll("path");
      assert.equal(paths.length, 2);
      assert.equal(paths[1]?.getAttribute("stroke-linecap"), "butt");
    } finally {
      view.unmount();
    }
  });

  await it("draws a full circle at every size", () => {
    for (const size of [12, 16, 24, 48, 64, 200]) {
      const view = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          { config: { preset: "elevated" } },
          createElement(ProgressRing, { testId: "ring", value: 40, size }),
        ),
      );
      try {
        for (const path of view.getByTestId("ring-svg").querySelectorAll("path")) {
          // SVG skips an arc that ends where it starts, so consecutive points have to differ.
          const points = [...(path.getAttribute("d") ?? "").matchAll(/([\d.]+ [\d.]+)(?= A|$)/g)];
          assert.equal(points.length, 3);
          assert.notEqual(points[0]?.[1], points[1]?.[1], `${String(size)}px`);
          assert.notEqual(points[1]?.[1], points[2]?.[1], `${String(size)}px`);
        }
      } finally {
        view.unmount();
      }
    }
  });

  await it("renders indeterminate mode without aria-valuenow in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(ProgressRing, { indeterminate: true }),
      ),
    );
    assert.ok(html.includes('role="progressbar"'));
    assert.ok(html.includes("<svg"));
    assert.equal(html.includes("aria-valuenow"), false);
  });

  await it("computes ring geometry via ProgressRingModel, ProgressRingController, and buildRingArcPath", () => {
    const model = new ProgressRingModel({
      value: 120,
      size: 64,
      strokeWidth: 6,
      indeterminate: false,
    });
    const controller = new ProgressRingController(model);

    assert.equal(controller.getState().clampedValue, 100);
    assert.equal(controller.getState().center, 32);
    assert.equal(controller.getState().radius, 29);
    assert.ok(
      buildRingArcPath({
        cx: 32,
        cy: 32,
        radius: 29,
        startAngleDeg: 0,
        endAngleDeg: 180,
      }).startsWith("M "),
    );
  });
});
