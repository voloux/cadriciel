import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { ElectronAdapterContext } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  ContextMenu,
  ContextMenuController,
  ContextMenuModel,
  ContextMenuOriginStyleResolver,
} from "../../../../dist/components/context-menu/index.js";

const ITEMS = [
  { id: "copy", label: "Copy", shortcut: "⌘C" },
  { id: "rename", label: "Rename" },
  { id: "sep", type: "separator" as const },
  { id: "delete", label: "Delete", tone: "danger" as const },
];

const renderControlledMenu = (open: boolean) =>
  createElement(
    VolouxProvider,
    { config: { preset: "elevated" } },
    createElement("button", { type: "button", "data-testid": "opener" }, "Open menu"),
    createElement(ContextMenu, {
      trigger: createElement("div", null, "Region"),
      items: ITEMS,
      open,
      portalDisabled: true,
      testId: "controlled-ctx",
    }),
  );

await describe("ContextMenu", async () => {
  await it("opens on right-click, selects an item, and closes on Escape", () => {
    const selected: string[] = [];

    const tree = DomTestController.renderWeb(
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
    const html = DomTestController.renderSsr(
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

    const tree = DomTestController.renderWeb(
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

      DomTestController.dispatchKey(copyItem, "ArrowDown");
      const renameItem = document.body.querySelector<HTMLElement>(
        '[data-testid="kb-ctx-item-rename"]',
      );
      assert.ok(renameItem !== null);
      assert.equal(document.activeElement, renameItem);

      DomTestController.dispatchKey(renameItem, "Enter");
      assert.deepEqual(selected, ["rename"]);
      assert.equal(document.body.querySelector('[data-testid="kb-ctx-menu"]'), null);
      assert.equal(document.activeElement, target);

      openMenu();
      const reopenedItem = document.activeElement;
      assert.ok(reopenedItem instanceof HTMLElement);
      DomTestController.dispatchKey(reopenedItem, "Escape");
      assert.equal(document.body.querySelector('[data-testid="kb-ctx-menu"]'), null);
      assert.equal(document.activeElement, target);
    } finally {
      tree.unmount();
    }
  });

  await it("returns focus to the control that opened it through the open prop", () => {
    const tree = DomTestController.renderWeb(renderControlledMenu(false));

    try {
      const opener = tree.getByTestId("opener");
      act(() => {
        opener.focus();
      });
      tree.rerender(renderControlledMenu(true));
      const firstItem = tree.getByTestId("controlled-ctx-item-copy");
      assert.equal(document.activeElement, firstItem);

      DomTestController.dispatchKey(firstItem, "Escape");
      assert.equal(document.activeElement, opener);
    } finally {
      tree.unmount();
    }
  });

  await it("delegates to Electron native context menu when useNativeMenu=true and adapter is provided", async () => {
    const selected: string[] = [];
    const nativeCalls: Array<{ readonly count: number; readonly x: number; readonly y: number }> =
      [];

    const tree = DomTestController.renderWeb(
      createElement(
        ElectronAdapterContext,
        {
          value: {
            contextMenu: {
              showNativeMenu: async (nativeItems, position) => {
                nativeCalls.push({
                  count: nativeItems.length,
                  x: position?.x ?? 0,
                  y: position?.y ?? 0,
                });
                await Promise.resolve();
                return "copy";
              },
            },
          },
        },
        createElement(
          VolouxProvider,
          { config: { preset: "elevated" } },
          createElement(ContextMenu, {
            trigger: createElement("div", null, "Native target"),
            items: [
              {
                id: "copy",
                label: "Copy",
                onSelect: () => {
                  selected.push("item:copy");
                },
              },
              { id: "sep", type: "separator" },
              { id: "delete", label: "Delete" },
            ],
            useNativeMenu: true,
            testId: "native-ctx",
            onSelect: (id: string) => {
              selected.push(`menu:${id}`);
            },
          }),
        ),
      ),
    );

    try {
      const trigger = tree.getByTestId("native-ctx-trigger");
      await act(async () => {
        trigger.dispatchEvent(
          new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: 45,
            clientY: 65,
          }),
        );
        await Promise.resolve();
      });

      assert.equal(document.body.querySelector('[data-testid="native-ctx-menu"]'), null);
      assert.deepEqual(nativeCalls, [{ count: 3, x: 45, y: 65 }]);
      assert.deepEqual(selected, ["item:copy", "menu:copy"]);
    } finally {
      tree.unmount();
    }
  });

  await it("manages action metadata, origin resolution, and selection via ContextMenuModel and ContextMenuController", () => {
    const model = new ContextMenuModel(false);
    const controller = new ContextMenuController(model);
    const selected: string[] = [];
    controller.syncOptions({
      items: ITEMS,
      disabled: false,
      useNativeMenu: false,
      onSelect: (id) => {
        selected.push(id);
      },
    });

    assert.equal(
      ContextMenuOriginStyleResolver.resolve({ placement: "bottom-start", isRtl: false }),
      "top left",
    );
    assert.equal(
      ContextMenuOriginStyleResolver.resolve({ placement: "top-end", isRtl: true }),
      "bottom left",
    );
    assert.deepEqual(controller.getActionMeta().focusableToItem, [0, 1, 3]);

    controller.openAt(12, 34, false);
    assert.equal(controller.getState().open, true);
    assert.equal(controller.getState().anchorX, 12);
    assert.equal(controller.getState().anchorY, 34);

    const renameItem = ITEMS[1];
    assert.ok(renameItem !== undefined);
    controller.selectItem(renameItem);
    assert.deepEqual(selected, ["rename"]);
    assert.equal(controller.getState().open, false);
  });
});
