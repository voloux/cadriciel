import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { VectorCanvas } from "../../../../../dist/primitives/components/vector-canvas/index.web.js";
import { VectorCanvasModel } from "../../../../../dist/primitives/components/vector-canvas/models/vector_canvas_model.js";

await describe("VectorCanvas", async () => {
  await it("renders SVG viewBox, ariaLabel, and paths", () => {
    const tree = DomTestController.renderWeb(
      createElement(VectorCanvas, {
        testId: "canvas",
        width: 48,
        height: 24,
        ariaLabel: "Sparkline",
        paths: [{ d: "M0 12 L24 4 L48 20", stroke: "#2563EB", strokeWidth: 2 }],
      }),
    );

    try {
      const canvas = tree.getByTestId("canvas");
      assert.equal(canvas.tagName.toLowerCase(), "svg");
      assert.equal(canvas.getAttribute("viewBox"), "0 0 48 24");
      assert.equal(canvas.getAttribute("aria-label"), "Sparkline");
      assert.equal(canvas.querySelectorAll("path").length, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("gives native adapters plain colors, and says which shapes have no fill", () => {
    const [line, area] = VectorCanvasModel.resolveNativePaths(
      [
        { d: "M0 0L10 10", stroke: "currentColor" },
        { d: "M0 0H10V10Z", fill: "var(--vx-fill-subtle, #eeeeee)" },
      ],
      "#112233",
      { "--vx-fill-subtle": "#e5e7eb" },
    );
    // Drawings without a fill would be filled with black.
    assert.deepEqual([line?.fill, line?.stroke], ["none", "#112233"]);
    assert.deepEqual([area?.fill, area?.stroke], ["#e5e7eb", undefined]);
  });

  await it("forwards strokeDasharray, strokeDashoffset, transition, animation, transformOrigin, and transformBox", () => {
    const tree = DomTestController.renderWeb(
      createElement(VectorCanvas, {
        testId: "animated-canvas",
        width: 100,
        height: 100,
        paths: [
          {
            d: "M10 10 L90 90",
            stroke: "#2563EB",
            strokeWidth: 4,
            strokeDasharray: "120 40",
            strokeDashoffset: 30,
            transition: "stroke-dashoffset 200ms ease",
            animation: "vx-dash 1s linear infinite",
            transformOrigin: "50% 50%",
          },
          { d: "M0 0 L10 10", stroke: "#000000", strokeDasharray: 12 },
        ],
      }),
    );

    try {
      const canvas = tree.getByTestId("animated-canvas");
      const paths = canvas.querySelectorAll("path");
      assert.equal(paths.length, 2);

      const first = paths.item(0);
      assert.ok(first instanceof SVGElement);
      assert.equal(first.getAttribute("stroke-dasharray"), "120 40");
      assert.equal(first.getAttribute("stroke-dashoffset"), "30");
      assert.equal(first.style.transition, "stroke-dashoffset 200ms ease");
      assert.equal(first.style.animation, "vx-dash 1s linear infinite");
      assert.equal(first.style.transformOrigin, "50% 50%");
      assert.equal(first.style.transformBox, "fill-box");

      const second = paths.item(1);
      assert.ok(second instanceof SVGElement);
      assert.equal(second.getAttribute("stroke-dasharray"), "12");
      assert.equal(second.getAttribute("style"), null);
      assert.equal(second.style.transformBox, "");
    } finally {
      tree.unmount();
    }
  });
});
