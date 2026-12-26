import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Chip, ChipController, ChipModel } from "../../../../dist/components/chip/index.js";

await describe("Chip", async () => {
  await it("renders selected checkmark, fires onPress, and removes via button or Delete/Backspace", () => {
    let presses = 0;
    let removals = 0;
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Chip, {
          testId: "filter-chip",
          label: "Design",
          variant: "filter",
          selected: true,
          onPress: () => {
            presses += 1;
          },
          onRemove: () => {
            removals += 1;
          },
        }),
      ),
    );

    try {
      const trigger = view.getByTestId("filter-chip-trigger");
      assert.equal(
        view.getByTestId("filter-chip-remove").getAttribute("data-vx-hit-expand"),
        "end",
        "a press on the end of the label does not remove the chip",
      );
      assert.equal(trigger.getAttribute("aria-pressed"), "true");
      assert.equal(view.getByTestId("filter-chip-check").getAttribute("aria-hidden"), "true");

      act(() => {
        trigger.click();
      });
      assert.equal(presses, 1);

      DomTestController.dispatchKey(trigger, "Delete");
      assert.equal(removals, 1);

      DomTestController.dispatchKey(trigger, "Backspace");
      assert.equal(removals, 2);

      act(() => {
        view.getByTestId("filter-chip-remove").click();
      });
      assert.equal(removals, 3);
    } finally {
      view.unmount();
    }
  });

  await it("renders status variant cleanly in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(Chip, { label: "Active", variant: "status", tone: "success" }),
      ),
    );
    assert.ok(html.includes("Active"));
    assert.ok(html.includes('role="status"'));
  });

  await it("handles interaction states and removal key checks via ChipModel and ChipController", () => {
    const model = new ChipModel(false);
    const controller = new ChipController(model);

    assert.equal(ChipController.shouldRemoveOnKey("Delete"), true);
    assert.equal(ChipController.shouldRemoveOnKey("Backspace"), true);
    assert.equal(ChipController.shouldRemoveOnKey("Enter"), false);

    assert.equal(controller.resolveSurfaceState(), "rest");
    controller.handleHoverIn();
    assert.equal(controller.resolveSurfaceState(), "hover");
    controller.handlePressIn();
    assert.equal(controller.resolveSurfaceState(), "press");
    controller.syncDisabled(true);
    assert.equal(controller.resolveSurfaceState(), "disabled");
  });
});
