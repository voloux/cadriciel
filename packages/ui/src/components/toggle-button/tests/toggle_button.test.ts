import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  ToggleButton,
  ToggleButtonController,
  ToggleButtonModel,
} from "../../../../dist/components/toggle-button/index.js";

await describe("ToggleButton", async () => {
  await it("toggles uncontrolled pressed state and updates aria-pressed", () => {
    const observed: boolean[] = [];

    const tree = DomTestController.renderWeb(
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
    const html = DomTestController.renderSsr(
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
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", defaults: { button: { textTransform: "uppercase" } } } },
        createElement(ToggleButton, {}, "Bold"),
      ),
    );
    assert.ok(html.includes("text-transform:uppercase"));
  });

  await it("toggles selection and surface states via ToggleButtonModel and ToggleButtonController", () => {
    const model = new ToggleButtonModel({ disabled: false, selected: false });
    const controller = new ToggleButtonController(model);

    assert.equal(controller.resolveSurfaceState(), "rest");
    assert.equal(controller.toggle(false), true);
    assert.equal(controller.resolveSurfaceState(), "selected");
    assert.equal(controller.toggle(false), false);
    assert.equal(controller.resolveSurfaceState(), "rest");

    controller.syncExternal(true, true);
    assert.equal(controller.resolveSurfaceState(), "disabled");
    assert.equal(controller.toggle(true), null);
  });
});
