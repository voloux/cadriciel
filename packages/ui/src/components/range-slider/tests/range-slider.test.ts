import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { RangeSlider } from "../../../../dist/components/range-slider/index.js";

await describe("RangeSlider", async () => {
  await it("enforces minGap and updates start/end thumbs via keyboard", () => {
    const observed: Array<readonly [number, number]> = [];

    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(RangeSlider, {
          min: 0,
          max: 100,
          step: 5,
          minGap: 10,
          defaultValue: [20, 80],
          testId: "price-range",
          onChange: (next: readonly [number, number]) => {
            observed.push(next);
          },
        }),
      ),
    );

    try {
      const startThumb = view.getByTestId("price-range-thumb-start");
      const endThumb = view.getByTestId("price-range-thumb-end");

      assert.equal(startThumb.getAttribute("role"), "slider");
      assert.equal(endThumb.getAttribute("role"), "slider");
      assert.equal(startThumb.getAttribute("aria-valuenow"), "20");
      assert.equal(endThumb.getAttribute("aria-valuenow"), "80");

      act(() => {
        startThumb.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
        );
      });
      assert.equal(startThumb.getAttribute("aria-valuenow"), "25");

      act(() => {
        endThumb.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
      });
      assert.equal(endThumb.getAttribute("aria-valuenow"), "75");

      assert.deepEqual(observed, [
        [25, 80],
        [25, 75],
      ]);
    } finally {
      view.unmount();
    }
  });

  await it("merges tooltips into a single capsule when thumbs are close", () => {
    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(RangeSlider, {
          min: 0,
          max: 100,
          defaultValue: [45, 50],
          testId: "close-range",
        }),
      ),
    );

    try {
      const merged = view.getByTestId("close-range-merged-tooltip");
      assert.ok(merged.textContent.includes("45"));
      assert.ok(merged.textContent.includes("50"));
    } finally {
      view.unmount();
    }
  });

  await it("renders two slider thumbs in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(RangeSlider, { min: 0, max: 100, value: [10, 90] }),
      ),
    );
    assert.ok(html.includes('aria-valuenow="10"'));
    assert.ok(html.includes('aria-valuenow="90"'));
  });
});
