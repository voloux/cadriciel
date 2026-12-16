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
  await it("moves focus into the menu, selects once per Enter, and returns focus to the trigger", () => {
    const selections: string[] = [];
    let primaryCount = 0;
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(SplitButton, {
          label: "Publish",
          testId: "kb-split",
          onPress: () => {
            primaryCount += 1;
          },
          onSelectMenuItem: (id: string) => {
            selections.push(id);
          },
          menuItems: [
            { id: "off", label: "Unavailable", disabled: true },
            { id: "draft", label: "Save as draft" },
            { id: "schedule", label: "Schedule post" },
          ],
        }),
      ),
    );

    try {
      const trigger = tree.getByTestId("kb-split-trigger");
      const doc = tree.container.ownerDocument;

      dispatchKey(trigger, "ArrowDown");
      const draft = tree.getByTestId("kb-split-item-draft");
      assert.equal(doc.activeElement, draft, "first enabled item receives focus");
      assert.equal(draft.getAttribute("tabindex"), "-1");

      dispatchKey(draft, "ArrowDown");
      assert.equal(doc.activeElement, tree.getByTestId("kb-split-item-schedule"));
      dispatchKey(tree.getByTestId("kb-split-item-schedule"), "ArrowDown");
      assert.equal(doc.activeElement, draft, "wraps past the disabled item");

      dispatchKey(draft, "Enter");
      assert.deepEqual(selections, ["draft"]);
      assert.equal(tree.container.querySelector('[role="menu"]'), null);
      assert.equal(doc.activeElement, trigger);

      dispatchKey(trigger, "ArrowDown");
      dispatchKey(trigger, "Enter");
      assert.deepEqual(selections, ["draft"], "Enter on the trigger only toggles the menu");
      assert.equal(tree.container.querySelector('[role="menu"]'), null);
      assert.equal(primaryCount, 0);
    } finally {
      tree.unmount();
    }
  });
});
