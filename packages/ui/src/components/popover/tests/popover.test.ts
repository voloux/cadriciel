import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { dispatchKey, dispatchPointer, renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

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
      assert.equal(document.body.querySelector('[data-testid="info-popover-content"]'), null);

      act(() => {
        trigger.click();
      });
      assert.equal(trigger.getAttribute("aria-expanded"), "true");
      const content = document.body.querySelector<HTMLElement>(
        '[data-testid="info-popover-content"]',
      );
      assert.ok(content !== null);
      assert.equal(content.getAttribute("role"), "dialog");
      assert.ok(content.textContent.includes("Popover details"));
      assert.ok(document.body.querySelector('[data-testid="info-popover-arrow"]') !== null);

      const outsideBtn = tree.getByTestId("outside-btn");
      dispatchPointer(outsideBtn, "pointerdown");
      assert.equal(document.body.querySelector('[data-testid="info-popover-content"]'), null);

      act(() => {
        trigger.click();
      });
      assert.ok(document.body.querySelector('[data-testid="info-popover-content"]') !== null);
      dispatchKey(trigger, "Escape");
      assert.equal(document.body.querySelector('[data-testid="info-popover-content"]'), null);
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

  await it("moves focus into the dialog on open and reports a single close with focus restored on Escape", () => {
    const openChanges: boolean[] = [];

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Popover,
          {
            trigger: "Details",
            testId: "focus-popover",
            onOpenChange: (next) => {
              openChanges.push(next);
            },
          },
          "Focusable popover body",
        ),
      ),
    );

    try {
      const trigger = tree.getByTestId("focus-popover-trigger");
      act(() => {
        trigger.focus();
        trigger.click();
      });
      const content = document.body.querySelector<HTMLElement>(
        '[data-testid="focus-popover-content"]',
      );
      assert.ok(content !== null);
      assert.equal(document.activeElement, content);

      // Escape pressed inside the portaled panel bubbles through React to the wrapper as well;
      // it must still be reported exactly once.
      dispatchKey(content, "Escape");
      assert.deepEqual(openChanges, [true, false]);
      assert.equal(document.body.querySelector('[data-testid="focus-popover-content"]'), null);
      assert.equal(document.activeElement, trigger);
    } finally {
      tree.unmount();
    }
  });
});
