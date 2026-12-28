import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  clampNumericValue,
  NumberInput,
  NumberInputController,
  NumberInputModel,
  parseNumericDraft,
} from "../../../../dist/components/number-input/index.js";

await describe("NumberInput", async () => {
  await it("steps with buttons and ArrowUp/ArrowDown (Shift 10x) and clamps to min/max", () => {
    let latest = 10;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(NumberInput, {
          defaultValue: 10,
          min: 0,
          max: 25,
          step: 1,
          testId: "qty",
          onChange: (next) => {
            latest = next;
          },
        }),
      ),
    );

    try {
      const input = tree.getByTestId("qty");
      assert.equal(input.getAttribute("role"), "spinbutton");

      const inc = tree.getByTestId("qty-increment");
      act(() => {
        inc.click();
      });
      assert.equal(latest, 11);

      act(() => {
        input.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowUp", shiftKey: true, bubbles: true }),
        );
      });
      assert.equal(latest, 21);

      act(() => {
        input.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowUp", shiftKey: true, bubbles: true }),
        );
      });
      assert.equal(latest, 25);

      const dec = tree.getByTestId("qty-decrement");
      act(() => {
        dec.click();
      });
      assert.equal(latest, 24);
    } finally {
      tree.unmount();
    }
  });

  await it("clamps values accurately and renders tabular-nums on SSR", () => {
    assert.equal(clampNumericValue(120, 0, 100, 2), 100);
    assert.equal(clampNumericValue(-5, 0, 100, 0), 0);

    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(NumberInput, { defaultValue: 42, min: 0, max: 100 }),
      ),
    );
    assert.ok(html.includes("tabular-nums"));
    assert.ok(html.includes('value="42"'));
  });

  await it("parses comma decimals, rejects non-decimal strings, and steps coarsely with PageUp/PageDown", () => {
    assert.equal(parseNumericDraft("1,5"), 1.5);
    assert.equal(parseNumericDraft(" -0.25 "), -0.25);
    assert.equal(parseNumericDraft("0x10"), null);
    assert.equal(parseNumericDraft("Infinity"), null);
    assert.equal(parseNumericDraft(""), null);

    let latest = 0;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", interaction: { scrubbing: { coarseMultiplier: 5 } } } },
        createElement(NumberInput, {
          defaultValue: 10,
          min: 0,
          max: 100,
          precision: 0,
          testId: "coarse",
          onChange: (next) => {
            latest = next;
          },
        }),
      ),
    );

    try {
      const input = tree.getByTestId("coarse");
      assert.equal(input.getAttribute("inputmode"), "numeric");
      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "PageUp", bubbles: true }));
      });
      assert.equal(latest, 15);
      act(() => {
        input.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowDown", shiftKey: true, bubbles: true }),
        );
      });
      assert.equal(latest, 10);
      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "PageDown", bubbles: true }));
      });
      assert.equal(latest, 5);
    } finally {
      tree.unmount();
    }
  });

  await it("shows plain numbers while they are edited, with the signs of the language", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" }, locale: "de" },
        createElement(NumberInput, { defaultValue: 1234.56789, locale: "de-DE", testId: "price" }),
        createElement(NumberInput, { defaultValue: 2026.5, testId: "year" }),
      ),
    );
    try {
      const input = tree.getByTestId("price");
      const readText = (): unknown => Reflect.get(input, "value");
      assert.equal(readText(), "1.234,56789", "nothing is rounded without `precision`");
      act(() => {
        input.focus();
      });
      assert.equal(readText(), "1234,56789");
      act(() => {
        input.blur();
      });
      assert.equal(readText(), "1.234,56789");
      assert.equal(Reflect.get(tree.getByTestId("year"), "value"), "2026,5");
    } finally {
      tree.unmount();
    }

    const controller = new NumberInputController(1234);
    controller.setLocale("de-DE");
    controller.handleChangeText("12345");
    assert.equal(controller.getState().value, 12_345);
    controller.handleChangeText("1.234,5");
    assert.equal(controller.getState().value, 1234.5);
    controller.handleChangeText("١٢٫٥");
    assert.equal(controller.getState().value, 12.5);
    controller.handleChangeText("1,5e3");
    assert.equal(controller.getState().value, 1500);
  });

  await it("steps, clamps, and formats via NumberInputModel and NumberInputController", () => {
    const model = new NumberInputModel(5, 0, 10, 2, 1, false);
    const controller = new NumberInputController(model);
    assert.equal(controller.stepBy(1, 1).kind, "stepped");
    assert.equal(controller.getState().value, 7);
    assert.equal(controller.stepBy(1, 2).kind, "hit-limit");
    assert.equal(controller.getState().value, 10);
    assert.equal(controller.stepBy(1, 1).kind, "clamped-limit");
    assert.equal(NumberInputController.formatDisplay(10, 1), "10.0");
  });
});
