import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  buildRadialArcPath,
  HoldToConfirmButton,
  HoldToConfirmButtonController,
  HoldToConfirmButtonModel,
} from "../../../../dist/components/hold-to-confirm-button/index.js";

await describe("HoldToConfirmButton", async () => {
  await it("cancels on early release and confirms after holding full duration", async () => {
    let confirmedCount = 0;
    let cancelledCount = 0;

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          HoldToConfirmButton,
          {
            durationMs: 60,
            progressStyle: "linear",
            confirmedLabel: "Deleted",
            testId: "hold-delete",
            onConfirm: () => {
              confirmedCount += 1;
            },
            onCancel: () => {
              cancelledCount += 1;
            },
          },
          "Hold to delete",
        ),
      ),
    );

    try {
      const btn = tree.getByTestId("hold-delete");

      DomTestController.dispatchPointer(btn, "pointerdown");
      DomTestController.dispatchPointer(btn, "pointerup");
      assert.equal(cancelledCount, 1);
      assert.equal(confirmedCount, 0);

      DomTestController.dispatchKey(btn, "Enter");
      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 110);
        });
      });

      assert.equal(confirmedCount, 1);
      assert.ok(btn.textContent.includes("Deleted"));
    } finally {
      tree.unmount();
    }
  });

  await it("does not confirm under a menu of the browser", (context) => {
    context.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
    const log: string[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          HoldToConfirmButton,
          {
            durationMs: 60,
            testId: "hold",
            onConfirm: () => {
              log.push("confirmed");
            },
            onCancel: () => {
              log.push("cancelled");
            },
          },
          "Hold to delete",
        ),
      ),
    );
    try {
      const button = tree.getByTestId("hold");
      // A click with Ctrl on a Mac: the release goes to the menu.
      act(() => {
        const press = { bubbles: true, ctrlKey: true, pointerType: "mouse" };
        button.dispatchEvent(new PointerEvent("pointerdown", press));
        button.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, ctrlKey: true }));
      });
      act(() => {
        context.mock.timers.tick(500);
      });
      assert.deepEqual(log, ["cancelled"]);
    } finally {
      tree.unmount();
    }
  });

  await it("builds radial arc paths and renders radial progress in SSR", () => {
    assert.equal(buildRadialArcPath(0, 8, 10), "");
    assert.ok(buildRadialArcPath(0.5, 8, 10).startsWith("M 10 2 A 8 8"));
    assert.ok(buildRadialArcPath(1, 8, 10).endsWith("Z"));

    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(
          HoldToConfirmButton,
          { progressStyle: "radial", onConfirm: () => {} },
          "Confirm wipe",
        ),
      ),
    );
    assert.ok(html.includes("Confirm wipe"));
  });

  await it("confirms once per physical key press even while the key auto-repeats", async () => {
    let confirmedCount = 0;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          HoldToConfirmButton,
          {
            durationMs: 40,
            testId: "hold-repeat",
            onConfirm: () => {
              confirmedCount += 1;
            },
          },
          "Hold to delete",
        ),
      ),
    );

    try {
      const btn = tree.getByTestId("hold-repeat");
      DomTestController.dispatchKey(btn, "Enter");
      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 90);
        });
      });
      assert.equal(confirmedCount, 1);

      DomTestController.dispatchKey(btn, "Enter");
      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 90);
        });
      });
      assert.equal(confirmedCount, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("derives interaction surface states via HoldToConfirmButtonModel and HoldToConfirmButtonController", () => {
    const model = new HoldToConfirmButtonModel({ disabled: false });
    const controller = new HoldToConfirmButtonController(model);

    assert.equal(controller.resolveSurfaceState(false), "rest");
    controller.handleHoverIn();
    assert.equal(controller.resolveSurfaceState(false), "hover");
    assert.equal(controller.resolveSurfaceState(true), "press");

    controller.handleFocus(true);
    assert.equal(controller.resolveSurfaceState(false), "focus");

    controller.syncDisabled(true);
    assert.equal(controller.resolveSurfaceState(true), "disabled");
  });
});
