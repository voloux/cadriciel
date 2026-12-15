import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { dispatchKey, renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { SplitButton } from "../../../../dist/components/split-button/index.js";

await describe("SplitButton", async () => {
  await it("invokes primary onPress, opens menu on ArrowDown, and selects menu item", () => {
    let primaryCount = 0;
    let selectedId = "";

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(SplitButton, {
          label: "Publish",
          testId: "publish-split",
          onPress: () => {
            primaryCount += 1;
          },
          onSelectMenuItem: (id: string) => {
            selectedId = id;
          },
          menuItems: [
            { id: "draft", label: "Save as draft" },
            { id: "schedule", label: "Schedule post" },
          ],
        }),
      ),
    );

    try {
      const primary = tree.getByTestId("publish-split-primary");
      const trigger = tree.getByTestId("publish-split-trigger");

      act(() => {
        primary.click();
      });
      assert.equal(primaryCount, 1);

      dispatchKey(trigger, "ArrowDown");
      const menu = tree.getByTestId("publish-split-menu");
      assert.equal(menu.getAttribute("role"), "menu");

      const draftItem = tree.getByTestId("publish-split-item-draft");
      act(() => {
        draftItem.click();
      });
      assert.equal(selectedId, "draft");

      dispatchKey(trigger, "ArrowDown");
      assert.equal(tree.getByTestId("publish-split-menu").getAttribute("role"), "menu");
      dispatchKey(trigger, "Escape");
      assert.equal(tree.container.querySelector('[role="menu"]'), null);
    } finally {
      tree.unmount();
    }
  });

  await it("renders SSR markup cleanly", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(SplitButton, {
          label: "Deploy",
          menuItems: [{ id: "staging", label: "Deploy staging" }],
        }),
      ),
    );
    assert.ok(html.includes("Deploy"));
  });
});
