import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { VolouxProvider } from "@voloux/surface";
import { dispatchKey, dispatchPointer, renderSsr, renderWeb } from "@voloux/test-utils";

import { Popover } from "../../../../dist/components/popover/index.js";

await describe("Popover", async () => {
  await it("toggles floating panel with arrow, closes on Escape and outside press", () => {
    const openChanges: boolean[] = [];

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          "div",
          null,
          createElement("button", { type: "button", "data-testid": "outside-btn" }, "Outside"),
          createElement(
            Popover,
            {
              trigger: "Open menu",
              placement: "bottom-start",
              showArrow: true,
              testId: "info-popover",
              onOpenChange: (next) => {
                openChanges.push(next);
              },
            },
            "Popover details",
          ),
        ),
      ),
    );

    try {
      const trigger = tree.getByTestId("info-popover-trigger");
      assert.equal(trigger.getAttribute("aria-expanded"), "false");
      assert.equal(tree.container.querySelector('[data-testid="info-popover-content"]'), null);

      act(() => {
        trigger.click();
      });
      assert.equal(trigger.getAttribute("aria-expanded"), "true");
      const content = tree.getByTestId("info-popover-content");
      assert.equal(content.getAttribute("role"), "dialog");
      assert.ok(content.textContent.includes("Popover details"));
      tree.getByTestId("info-popover-arrow");

      const outsideBtn = tree.getByTestId("outside-btn");
      dispatchPointer(outsideBtn, "pointerdown");
      assert.equal(tree.container.querySelector('[data-testid="info-popover-content"]'), null);

      act(() => {
        trigger.click();
      });
      tree.getByTestId("info-popover-content");
      dispatchKey(trigger, "Escape");
      assert.equal(tree.container.querySelector('[data-testid="info-popover-content"]'), null);
      assert.deepEqual(openChanges, [true, false, true, false]);
    } finally {
      tree.unmount();
    }
  });

  await it("supports defaultOpen and SSR rendering", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Popover,
          { defaultOpen: true, trigger: "Info", showArrow: true },
          "SSR popover body",
        ),
      ),
    );
    assert.ok(html.includes('role="dialog"'));
    assert.ok(html.includes("SSR popover body"));
  });
});
