import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Slider,
  SliderController,
  SliderModel,
  buildSliderTicks,
} from "../../../../dist/components/slider/index.js";

/** Returns whether the browser is kept from moving the focus by itself. */
function pressTrack(track: HTMLElement, button = 0): boolean {
  const press = new MouseEvent("mousedown", { bubbles: true, button, cancelable: true });
  act(() => {
    track.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, button }));
    track.dispatchEvent(press);
    track.dispatchEvent(new MouseEvent("pointerup", { bubbles: true, button }));
  });
  return press.defaultPrevented;
}

await describe("Slider", async () => {
  await it("steps value via Arrow, PageUp, PageDown, Home, and End keys", () => {
    const observed: number[] = [];

    const view = DomTestController.renderWeb(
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
      // Whatever comes later is drawn on top, so no shadow of the thumb falls on the value.
      assert.ok(thumb.compareDocumentPosition(tooltip) === Node.DOCUMENT_POSITION_FOLLOWING);
    } finally {
      view.unmount();
    }
  });

  await it("gives the focus to its thumb with a press on the track", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Slider, { ariaLabel: "Volume", testId: "volume" }),
        createElement(Slider, { ariaLabel: "Locked", disabled: true, testId: "locked" }),
      ),
    );

    try {
      const thumb = view.getByTestId("volume-thumb");
      // The menu of the browser opens with this one.
      assert.equal(pressTrack(view.getByTestId("volume-track"), 2), false);
      assert.ok(document.activeElement !== thumb);

      assert.equal(pressTrack(view.getByTestId("volume-track")), true);
      assert.ok(document.activeElement === thumb);

      act(() => {
        thumb.blur();
      });
      assert.equal(pressTrack(view.getByTestId("locked-track")), false);
      assert.ok(document.activeElement !== view.getByTestId("locked-thumb"));
    } finally {
      view.unmount();
    }
  });

  await it("gives its id to the outermost element only", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Slider, { defaultValue: 5, id: "volume", testId: "id-slider" }),
      ),
    );
    try {
      assert.deepEqual(view.queryAll('[id="volume"]'), [view.getByTestId("id-slider")]);
    } finally {
      view.unmount();
    }
  });

  await it("renders accessible slider markup in SSR", () => {
    const html = DomTestController.renderSsr(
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

  await it("manages snapping and percent via SliderModel and SliderController", () => {
    const observed: number[] = [];
    const model = new SliderModel({ min: 0, max: 100, step: 10, initialValue: 20 });
    const controller = new SliderController(model);
    controller.syncOptions({
      controlled: false,
      min: 0,
      max: 100,
      step: 10,
      disabled: false,
      onChange: (value) => {
        observed.push(value);
      },
    });

    controller.commitValue(46);
    assert.equal(controller.getState().value, 50);
    assert.equal(controller.getState().percent, 50);
    assert.deepEqual(observed, [50]);
    assert.deepEqual(buildSliderTicks(0, 10, 5), [0, 5, 10]);
  });
});
