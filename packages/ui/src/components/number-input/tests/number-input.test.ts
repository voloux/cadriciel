import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { clampNumericValue, NumberInput } from "../../../../dist/components/number-input/index.js";

await describe("NumberInput", async () => {
  await it("steps with buttons and ArrowUp/ArrowDown (Shift 10x) and clamps to min/max", () => {
    let latest = 10;
    const tree = renderWeb(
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

    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(NumberInput, { defaultValue: 42, min: 0, max: 100 }),
      ),
    );
    assert.ok(html.includes("tabular-nums"));
    assert.ok(html.includes('value="42"'));
  });
});
