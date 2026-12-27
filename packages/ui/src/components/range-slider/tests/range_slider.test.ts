import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  RangeSlider,
  RangeSliderController,
  RangeSliderModel,
} from "../../../../dist/components/range-slider/index.js";

function firePointer(element: Element, type: string, clientX: number, clientY = 0): void {
  act(() => {
    element.dispatchEvent(
      new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY }),
    );
  });
}

await describe("RangeSlider", async () => {
  await it("enforces minGap and updates start/end thumbs via keyboard", () => {
    const observed: Array<readonly [number, number]> = [];

    const view = DomTestController.renderWeb(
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
    const view = DomTestController.renderWeb(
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
      const thumb = view.getByTestId("close-range-thumb-end");
      assert.ok(thumb.compareDocumentPosition(merged) === Node.DOCUMENT_POSITION_FOLLOWING);
    } finally {
      view.unmount();
    }
  });

  await it("renders two slider thumbs in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(RangeSlider, { min: 0, max: 100, value: [10, 90] }),
      ),
    );
    assert.ok(html.includes('aria-valuenow="10"'));
    assert.ok(html.includes('aria-valuenow="90"'));
  });

  await it("moves and focuses the end thumb when overlapping thumbs are pressed on their right", () => {
    const observed: Array<readonly [number, number]> = [];
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(RangeSlider, {
          min: 0,
          max: 100,
          step: 5,
          defaultValue: [50, 50],
          testId: "overlap-range",
          onChange: (next: readonly [number, number]) => {
            observed.push(next);
          },
        }),
      ),
    );

    try {
      const track = view.getByTestId("overlap-range-track");
      Object.defineProperty(track, "getBoundingClientRect", {
        value: () => ({ left: 0, top: 0, width: 200, height: 24 }),
      });
      firePointer(track, "pointerdown", 160);
      firePointer(track, "mousedown", 160);
      firePointer(track, "pointerup", 160);
      assert.deepEqual(observed, [[50, 80]]);
      // The arrow keys move the same thumb.
      assert.ok(document.activeElement === view.getByTestId("overlap-range-thumb-end"));

      firePointer(track, "pointerdown", 20);
      firePointer(track, "mousedown", 20);
      firePointer(track, "pointerup", 20);
      assert.deepEqual(observed.at(-1), [10, 80]);
      assert.ok(document.activeElement === view.getByTestId("overlap-range-thumb-start"));
    } finally {
      view.unmount();
    }
  });

  await it("enforces minGap via RangeSliderModel and RangeSliderController", () => {
    const observed: Array<readonly [number, number]> = [];
    const model = new RangeSliderModel({
      min: 0,
      max: 100,
      step: 5,
      minGap: 10,
      initialValue: [20, 80],
    });
    const controller = new RangeSliderController(model);
    controller.syncOptions({
      controlled: false,
      min: 0,
      max: 100,
      step: 5,
      minGap: 10,
      disabled: false,
      onChange: (tuple) => {
        observed.push(tuple);
      },
    });

    controller.commitThumb(0, 75);
    assert.equal(controller.getState().low, 70);
    assert.equal(controller.getState().high, 80);
    assert.deepEqual(observed, [[70, 80]]);
  });
});
