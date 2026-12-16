import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { dispatchKey, renderSsr, renderWeb } from "@voloux/test-utils";
import { Icon } from "@voloux/ui/primitives";
import { VolouxProvider } from "@voloux/ui/surface";

import { ActionBar } from "../../../../dist/components/action-bar/index.js";

await describe("ActionBar", async () => {
  await it("hides when selectedCount is 0, shows when > 0, invokes actions, and dismisses on Escape", () => {
    let archived = 0;
    let cleared = 0;

    const emptyTree = renderWeb(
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

    const activeTree = renderWeb(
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

      dispatchKey(bar, "Escape");
      assert.equal(cleared, 1);

      const clearBtn = activeTree.getByTestId("bulk-bar-clear");
      clearBtn.click();
      assert.equal(cleared, 2);
    } finally {
      activeTree.unmount();
    }
  });

  await it("renders SSR markup cleanly when selectedCount > 0", () => {
    const html = renderSsr(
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
});
