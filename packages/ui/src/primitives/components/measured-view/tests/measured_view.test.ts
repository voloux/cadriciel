import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { MeasuredView } from "../../../../../dist/primitives/components/measured-view/index.web.js";

import type { BoundingRect } from "@voloux/ui/core";

function createMockDomRect(x: number, y: number, width: number, height: number): DOMRect {
  return {
    x,
    y,
    width,
    height,
    top: y,
    left: x,
    right: x + width,
    bottom: y + height,
    toJSON: (): Record<string, number> => ({ x, y, width, height }),
  };
}

await describe("MeasuredView", async () => {
  await it("reports initial measurement via onMeasure", () => {
    let measuredCount = 0;

    const tree = DomTestController.renderWeb(
      createElement(
        MeasuredView,
        {
          testId: "measured",
          onMeasure: () => {
            measuredCount += 1;
          },
        },
        "Measured content",
      ),
    );

    try {
      const el = tree.getByTestId("measured");
      assert.equal(el.textContent, "Measured content");
      assert.ok(measuredCount >= 1);
    } finally {
      tree.unmount();
    }
  });

  await it("triggers a fresh measurement when measureKey changes", () => {
    const rects: BoundingRect[] = [];
    const onMeasure = (rect: BoundingRect): void => {
      rects.push(rect);
    };

    const tree = DomTestController.renderWeb(
      createElement(MeasuredView, { testId: "measured-keyed", measureKey: "v1", onMeasure }, "A"),
    );

    try {
      const el = tree.getByTestId("measured-keyed");
      assert.equal(rects.length, 1);

      let currentRect = createMockDomRect(12, 24, 180, 64);
      el.getBoundingClientRect = (): DOMRect => currentRect;

      // Re-rendering with the same measureKey does not re-trigger measurement.
      tree.rerender(
        createElement(MeasuredView, { testId: "measured-keyed", measureKey: "v1", onMeasure }, "A"),
      );
      assert.equal(rects.length, 1);

      // Changing measureKey triggers a fresh measurement and reports the updated rect.
      tree.rerender(
        createElement(MeasuredView, { testId: "measured-keyed", measureKey: "v2", onMeasure }, "B"),
      );
      assert.equal(rects.length, 2);
      assert.deepEqual(rects.at(-1), { x: 12, y: 24, width: 180, height: 64 });

      // Changing measureKey again picks up further layout changes.
      currentRect = createMockDomRect(40, 80, 240, 96);
      tree.rerender(
        createElement(MeasuredView, { testId: "measured-keyed", measureKey: 3, onMeasure }, "C"),
      );
      assert.equal(rects.length, 3);
      assert.deepEqual(rects.at(-1), { x: 40, y: 80, width: 240, height: 96 });
    } finally {
      tree.unmount();
    }
  });
});
