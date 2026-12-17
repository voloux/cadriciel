import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { Icon } from "@voloux/ui/primitives";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  ActionBar,
  ActionBarController,
  ActionBarModel,
} from "../../../../dist/components/action-bar/index.js";

await describe("ActionBar", async () => {
  await it("hides when selectedCount is 0, shows when > 0, invokes actions, and dismisses on Escape", () => {
    let archived = 0;
    let cleared = 0;

    const emptyTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "liquid-glass" } },
        createElement(ActionBar, {
          selectedCount: 0,
          testId: "bulk-bar",
          actions: [],
          onClear: () => {
            cleared += 1;
          },
        }),
      ),
    );
    try {
      assert.equal(emptyTree.container.querySelector('[data-testid="bulk-bar"]'), null);
    } finally {
      emptyTree.unmount();
    }

    const activeTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "liquid-glass" } },
        createElement(ActionBar, {
          selectedCount: 4,
          testId: "bulk-bar",
          actions: [
            {
              id: "archive",
              label: "Archive",
              icon: createElement(Icon, { name: "trash3" }),
              onPress: () => {
                archived += 1;
              },
            },
          ],
          onClear: () => {
            cleared += 1;
          },
        }),
      ),
    );

    try {
      const bar = activeTree.getByTestId("bulk-bar");
      assert.equal(bar.getAttribute("role"), "toolbar");
      assert.equal(activeTree.getByTestId("bulk-bar-count").textContent, "4 selected");
      assert.notEqual(
        activeTree.getByTestId("bulk-bar-count").closest('[role="status"][aria-live="polite"]'),
        null,
      );

      const archiveBtn = activeTree.getByTestId("bulk-bar-action-archive");
      archiveBtn.click();
      assert.equal(archived, 1);

      DomTestController.dispatchKey(bar, "Escape");
      assert.equal(cleared, 1);

      const clearBtn = activeTree.getByTestId("bulk-bar-clear");
      clearBtn.click();
      assert.equal(cleared, 2);
    } finally {
      activeTree.unmount();
    }
  });

  await it("renders SSR markup cleanly when selectedCount > 0", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ActionBar, {
          selectedCount: 2,
          actions: [{ id: "export", label: "Export", onPress: () => {} }],
          onClear: () => {},
        }),
      ),
    );
    assert.ok(html.includes("2 selected"));
    assert.ok(html.includes("Export"));
  });

  await it("manages visibility, clear button state, and formatting via ActionBarModel and ActionBarController", () => {
    const model = new ActionBarModel(0);
    const controller = new ActionBarController(model);

    assert.equal(controller.getState().visible, false);
    assert.equal(ActionBarController.formatCountText(3), "3 selected");
    assert.equal(
      ActionBarController.formatCountText(3, (n) => `${String(n)} items`),
      "3 items",
    );
    assert.equal(ActionBarController.shouldClearOnKey("Escape"), true);
    assert.equal(ActionBarController.shouldClearOnKey("Enter"), false);

    controller.syncSelectedCount(2);
    assert.equal(controller.getState().visible, true);

    controller.handleClearHoverIn();
    controller.handleClearFocus(true);
    assert.equal(controller.getState().clearHovered, true);
    assert.equal(controller.getState().clearFocused, true);

    controller.syncSelectedCount(0);
    assert.equal(controller.getState().visible, false);
    assert.equal(controller.getState().clearHovered, false);
  });

  await it("omits fixed center translateX when positioned via custom left/right style", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ActionBar, {
          selectedCount: 3,
          testId: "inline-bar",
          actions: [{ id: "archive", label: "Archive", onPress: () => {} }],
          onClear: () => {},
          style: { position: "absolute", left: 8, right: 8, bottom: 8 },
        }),
      ),
    );

    try {
      const bar = tree.getByTestId("inline-bar");
      const safeArea = bar.parentElement?.parentElement;
      assert.ok(safeArea instanceof HTMLElement);
      assert.equal(safeArea.style.position, "absolute");
      assert.equal(safeArea.style.transform, "");
    } finally {
      tree.unmount();
    }
  });
});
