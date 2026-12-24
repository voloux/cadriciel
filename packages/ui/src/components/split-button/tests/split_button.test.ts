import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { InputModalityController } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  SplitButton,
  SplitButtonController,
  SplitButtonModel,
} from "../../../../dist/components/split-button/index.js";

await describe("SplitButton", async () => {
  await it("invokes primary onPress, opens menu on ArrowDown, and selects menu item", () => {
    let primaryCount = 0;
    let selectedId = "";

    const tree = DomTestController.renderWeb(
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

      DomTestController.dispatchKey(trigger, "ArrowDown");
      const menu = tree.getByTestId("publish-split-menu");
      assert.equal(menu.getAttribute("role"), "menu");

      const draftItem = tree.getByTestId("publish-split-item-draft");
      act(() => {
        draftItem.click();
      });
      assert.equal(selectedId, "draft");

      DomTestController.dispatchKey(trigger, "ArrowDown");
      assert.equal(tree.getByTestId("publish-split-menu").getAttribute("role"), "menu");
      DomTestController.dispatchKey(trigger, "Escape");
      assert.equal(tree.container.querySelector('[role="menu"]'), null);
    } finally {
      tree.unmount();
    }
  });

  await it("renders SSR markup cleanly", () => {
    const html = DomTestController.renderSsr(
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
    const tree = DomTestController.renderWeb(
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

      DomTestController.dispatchKey(trigger, "ArrowDown");
      const draft = tree.getByTestId("kb-split-item-draft");
      assert.equal(doc.activeElement, draft, "first enabled item receives focus");
      assert.equal(draft.getAttribute("tabindex"), "-1");

      DomTestController.dispatchKey(draft, "ArrowDown");
      assert.equal(doc.activeElement, tree.getByTestId("kb-split-item-schedule"));
      DomTestController.dispatchKey(tree.getByTestId("kb-split-item-schedule"), "ArrowDown");
      assert.equal(doc.activeElement, draft, "wraps past the disabled item");

      DomTestController.dispatchKey(draft, "Enter");
      assert.deepEqual(selections, ["draft"]);
      assert.equal(tree.container.querySelector('[role="menu"]'), null);
      assert.equal(doc.activeElement, trigger);

      DomTestController.dispatchKey(trigger, "ArrowDown");
      DomTestController.dispatchKey(trigger, "Enter");
      assert.deepEqual(selections, ["draft"], "Enter on the trigger only toggles the menu");
      assert.equal(tree.container.querySelector('[role="menu"]'), null);
      assert.equal(primaryCount, 0);
    } finally {
      tree.unmount();
    }
  });

  await it("draws the focus ring on the focused half only, without clipping it", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(SplitButton, {
          label: "Publish",
          testId: "ring",
          menuItems: [{ id: "draft", label: "Save as draft" }],
        }),
      ),
    );
    try {
      const primary = tree.getByTestId("ring-primary");
      const trigger = tree.getByTestId("ring-trigger");
      act(() => {
        InputModalityController.setModality("keyboard");
        trigger.focus();
      });
      assert.notEqual(trigger.style.boxShadow, "");
      assert.equal(primary.style.boxShadow, "");
      const frame = trigger.closest<HTMLElement>("[data-vx-surface]");
      assert.notEqual(frame?.style.overflow, "hidden");
      assert.equal(frame?.dataset.vxState, "rest");
    } finally {
      tree.unmount();
      InputModalityController.resetForTests();
    }
  });

  await it("resolves menu navigation and surface states via SplitButtonModel and SplitButtonController", () => {
    const model = new SplitButtonModel(false, false);
    const controller = new SplitButtonController(model);
    const items = [
      { id: "a", label: "A", disabled: true },
      { id: "b", label: "B" },
      { id: "c", label: "C" },
    ];

    assert.deepEqual(SplitButtonController.resolveTargetItem(items, "first", -1), {
      index: 1,
      id: "b",
    });
    assert.deepEqual(SplitButtonController.resolveTargetItem(items, "next", 1), {
      index: 2,
      id: "c",
    });
    assert.deepEqual(SplitButtonController.resolveTargetItem(items, "previous", 1), {
      index: 2,
      id: "c",
    });

    controller.toggleMenu();
    assert.equal(controller.getState().menuOpen, true);
    controller.handlePrimaryPressIn();
    assert.equal(controller.resolveSurfaceState(), "press");
    controller.syncExternal(false, true);
    assert.equal(controller.resolveSurfaceState(), "loading");
    assert.equal(controller.getState().menuOpen, false);
  });
});
