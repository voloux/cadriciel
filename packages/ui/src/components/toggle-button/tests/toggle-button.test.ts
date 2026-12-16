import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { ToggleButton } from "../../../../dist/components/toggle-button/index.js";

await describe("ToggleButton", async () => {
  await it("toggles uncontrolled pressed state and updates aria-pressed", () => {
    const observed: boolean[] = [];

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          ToggleButton,
          {
            defaultPressed: false,
            testId: "mute-toggle",
            onPressedChange: (next: boolean) => {
              observed.push(next);
            },
          },
          "Mute",
        ),
      ),
    );

    try {
      const btn = tree.getByTestId("mute-toggle");
      assert.equal(btn.getAttribute("aria-pressed"), "false");

      act(() => {
        btn.click();
      });
      assert.equal(btn.getAttribute("aria-pressed"), "true");

      act(() => {
        btn.click();
      });
      assert.equal(btn.getAttribute("aria-pressed"), "false");
      assert.deepEqual(observed, [true, false]);
    } finally {
      tree.unmount();
    }
  });

  await it("renders pressed state in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(ToggleButton, { pressed: true }, "Bold"),
      ),
    );
    assert.ok(html.includes('aria-pressed="true"'));
    assert.ok(html.includes("Bold"));
  });
  await it("applies config.defaults.button.textTransform to the label", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", defaults: { button: { textTransform: "uppercase" } } } },
        createElement(ToggleButton, {}, "Bold"),
      ),
    );
    assert.ok(html.includes("text-transform:uppercase"));
  });
});
