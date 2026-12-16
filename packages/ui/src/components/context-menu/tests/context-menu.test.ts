import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { dispatchKey, renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { ContextMenu } from "../../../../dist/components/context-menu/index.js";

const ITEMS = [
  { id: "copy", label: "Copy", shortcut: "⌘C" },
  { id: "rename", label: "Rename" },
  { id: "sep", type: "separator" as const },
  { id: "delete", label: "Delete", tone: "danger" as const },
];

await describe("ContextMenu", async () => {
  await it("opens on right-click, selects an item, and closes on Escape", () => {
    const selected: string[] = [];

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ContextMenu, {
          trigger: createElement("div", null, "Right click target"),
          items: ITEMS,
          testId: "row-ctx",
          onSelect: (id: string) => {
            selected.push(id);
          },
        }),
      ),
    );

    try {
      const trigger = tree.getByTestId("row-ctx-trigger");
      assert.equal(document.body.querySelector('[data-testid="row-ctx-menu"]'), null);

      act(() => {
        trigger.dispatchEvent(
          new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: 40,
            clientY: 80,
          }),
        );
      });

      const menu = document.body.querySelector<HTMLElement>('[data-testid="row-ctx-menu"]');
      assert.ok(menu !== null);
      assert.equal(menu.getAttribute("role"), "menu");
      assert.ok(menu.textContent.includes("Copy"));
      assert.ok(menu.textContent.includes("⌘C"));

      const renameItem = document.body.querySelector<HTMLElement>(
        '[data-testid="row-ctx-item-rename"]',
      );
      assert.ok(renameItem !== null);
      assert.equal(renameItem.getAttribute("role"), "menuitem");

      act(() => {
        renameItem.click();
      });
      assert.deepEqual(selected, ["rename"]);
      assert.equal(document.body.querySelector('[data-testid="row-ctx-menu"]'), null);

      // Reopen and dismiss via Escape
      act(() => {
        trigger.dispatchEvent(
          new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: 20,
            clientY: 20,
          }),
        );
      });
      const reopened = document.body.querySelector<HTMLElement>('[data-testid="row-ctx-menu"]');
      assert.ok(reopened !== null);
      act(() => {
        reopened.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      });
      assert.equal(document.body.querySelector('[data-testid="row-ctx-menu"]'), null);
    } finally {
      tree.unmount();
    }
  });

  await it("renders trigger content in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(ContextMenu, {
          trigger: createElement("span", null, "Inspect me"),
          items: ITEMS,
        }),
      ),
    );
    assert.ok(html.includes("Inspect me"));
  });

  await it("focuses the first item, selects once on Enter, and restores focus to the previously focused element", () => {
    const selected: string[] = [];

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ContextMenu, {
          trigger: createElement(
            "button",
            { type: "button", "data-testid": "kb-ctx-target" },
            "Target",
          ),
          items: ITEMS,
          testId: "kb-ctx",
          onSelect: (id: string) => {
            selected.push(id);
          },
        }),
      ),
    );

    const openMenu = (): void => {
      act(() => {
        tree
          .getByTestId("kb-ctx-trigger")
          .dispatchEvent(
            new MouseEvent("contextmenu", {
              bubbles: true,
              cancelable: true,
              clientX: 10,
              clientY: 10,
            }),
          );
      });
    };

    try {
      const target = tree.getByTestId("kb-ctx-target");
      act(() => {
        target.focus();
      });
      openMenu();

      const copyItem = document.body.querySelector<HTMLElement>('[data-testid="kb-ctx-item-copy"]');
      assert.ok(copyItem !== null);
      assert.equal(document.activeElement, copyItem);

      dispatchKey(copyItem, "ArrowDown");
      const renameItem = document.body.querySelector<HTMLElement>(
        '[data-testid="kb-ctx-item-rename"]',
      );
      assert.ok(renameItem !== null);
      assert.equal(document.activeElement, renameItem);

      dispatchKey(renameItem, "Enter");
      assert.deepEqual(selected, ["rename"]);
      assert.equal(document.body.querySelector('[data-testid="kb-ctx-menu"]'), null);
      assert.equal(document.activeElement, target);

      openMenu();
      const reopenedItem = document.activeElement;
      assert.ok(reopenedItem instanceof HTMLElement);
      dispatchKey(reopenedItem, "Escape");
      assert.equal(document.body.querySelector('[data-testid="kb-ctx-menu"]'), null);
      assert.equal(document.activeElement, target);
    } finally {
      tree.unmount();
    }
  });
});
