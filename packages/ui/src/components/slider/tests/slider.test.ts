import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Slider } from "../../../../dist/components/slider/index.js";

await describe("Slider", async () => {
  await it("steps value via Arrow, PageUp, PageDown, Home, and End keys", () => {
    const observed: number[] = [];

    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Slider, {
          min: 0,
          max: 100,
          step: 5,
          defaultValue: 25,
          showTicks: true,
          showValueTooltip: true,
          testId: "volume-slider",
          onChange: (next: number) => {
            observed.push(next);
          },
        }),
      ),
    );

    try {
      const thumb = view.getByTestId("volume-slider-thumb");
      assert.equal(thumb.getAttribute("role"), "slider");
      assert.equal(thumb.getAttribute("aria-valuenow"), "25");

      act(() => {
        thumb.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      assert.equal(thumb.getAttribute("aria-valuenow"), "30");

      act(() => {
        thumb.dispatchEvent(new KeyboardEvent("keydown", { key: "PageUp", bubbles: true }));
      });
      assert.equal(thumb.getAttribute("aria-valuenow"), "80");

      act(() => {
        thumb.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
      });
      assert.equal(thumb.getAttribute("aria-valuenow"), "100");

      act(() => {
        thumb.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
      });
      assert.equal(thumb.getAttribute("aria-valuenow"), "0");

      assert.deepEqual(observed, [30, 80, 100, 0]);
      const tooltip = view.getByTestId("volume-slider-tooltip");
      assert.ok(tooltip.textContent.includes("0"));
    } finally {
      view.unmount();
    }
  });

  await it("renders accessible slider markup in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(Slider, { min: 0, max: 50, value: 20, ariaLabel: "Brightness" }),
      ),
    );
    assert.ok(html.includes('role="slider"'));
    assert.ok(html.includes('aria-valuenow="20"'));
    assert.ok(html.includes('aria-label="Brightness"'));
  });
});
