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

import type { TestContext } from "node:test";

import type { ReactElement } from "react";

import type { OpenChangeDetails } from "@voloux/ui/core";

import type { ContextMenuItem } from "../../../../dist/components/context-menu/index.js";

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

const REGION = { clientX: 40, clientY: 80 };

/** A menu around a region, which writes what it reports into `log`. */
const regionMenu = (log: string[], items: readonly ContextMenuItem[] = ITEMS): ReactElement =>
  createElement(
    VolouxProvider,
    null,
    createElement(ContextMenu, {
      trigger: createElement("button", { type: "button", "data-testid": "region" }, "Region"),
      items,
      testId: "ctx",
      onOpenChange: (open: boolean, details?: OpenChangeDetails) => {
        log.push(open ? "open" : `closed by ${String(details?.reason)}`);
      },
      onSelect: (id: string) => {
        log.push(id);
      },
    }),
  );

/** An element of the page, also inside of a portal. */
const getById = (testId: string): HTMLElement => {
  const element = document.body.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  assert.ok(element !== null, testId);
  return element;
};

const send = (target: Element, type: string, init: PointerEventInit = {}): void => {
  act(() => {
    target.dispatchEvent(
      new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, ...init }),
    );
  });
};

const pressRight = (target: Element, point = REGION): void => {
  send(target, "pointerdown", { ...point, button: 2, buttons: 2, pointerType: "mouse" });
  send(target, "contextmenu", { ...point, button: 2, buttons: 2 });
};

/** Gives an element a place on the page, because the test DOM has no layout. */
const place = (node: Element | null | undefined, top: number, height: number): void => {
  assert.ok(node);
  const rect = { left: 46, top, width: 180, height };
  Object.defineProperty(node, "getBoundingClientRect", { configurable: true, value: () => rect });
};

const focusedId = (): string | null | undefined =>
  document.activeElement?.getAttribute("data-testid");

/** Mocked time passes in small steps, so that what each timer starts can run as well. */
const passTime = (context: TestContext, ms: number): void => {
  for (let passed = 0; passed < ms; passed += 20) {
    act(() => {
      context.mock.timers.tick(20);
    });
  }
};

/** Whether a press on an element leaves the focus where it is. */
const keepsFocus = (target: Element | null | undefined): boolean => {
  const event = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
  act(() => {
    target?.dispatchEvent(event);
  });
  return event.defaultPrevented;
};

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

  await it("selects an item with a tap after a long press, and not before its click", (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const log: string[] = [];
    const tree = DomTestController.renderWeb(regionMenu(log));
    try {
      const region = getById("region");
      send(region, "pointerdown", { ...REGION, pointerType: "touch" });
      passTime(context, 600);
      send(region, "contextmenu", { ...REGION, pointerType: "touch" });
      assert.deepEqual(log, ["open"], "one press opens the menu once");
      send(region, "pointerup", { ...REGION, pointerType: "touch" });
      passTime(context, 20);

      // The browser clicks what lies below, when the menu goes with the release of the finger.
      const rename = getById("ctx-item-rename");
      send(rename, "pointerdown", { pointerId: 2, pointerType: "touch" });
      send(rename, "pointerup", { pointerId: 2, pointerType: "touch" });
      assert.deepEqual(log, ["open"]);
      act(() => {
        rename.click();
      });
      assert.deepEqual(log, ["open", "rename", "closed by item-press"]);
    } finally {
      tree.unmount();
    }
  });

  await it("opens only the inner one of two menus with a long press", (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const opened: string[] = [];
    const nested = (isInnerDisabled: boolean): ReactElement =>
      createElement(
        VolouxProvider,
        null,
        createElement(ContextMenu, {
          items: ITEMS,
          testId: "outer",
          trigger: createElement(ContextMenu, {
            disabled: isInnerDisabled,
            items: ITEMS,
            testId: "inner",
            trigger: createElement("div", { "data-testid": "region" }, "Region"),
            onOpenChange: () => {
              opened.push("inner");
            },
          }),
          onOpenChange: () => {
            opened.push("outer");
          },
        }),
      );
    const longPress = (): void => {
      send(getById("region"), "pointerdown", { ...REGION, pointerType: "touch" });
      passTime(context, 600);
      send(getById("region"), "pointerup", { ...REGION, pointerType: "touch" });
      passTime(context, 20);
    };
    const tree = DomTestController.renderWeb(nested(false));
    try {
      longPress();
      assert.deepEqual(opened.splice(0), ["inner"]);
    } finally {
      tree.unmount();
    }

    const treeWithDisabledMenu = DomTestController.renderWeb(nested(true));
    try {
      longPress();
      assert.deepEqual(opened, ["outer"]);
    } finally {
      treeWithDisabledMenu.unmount();
    }
  });

  await it("selects the item to which the finger slides after a long press", (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const log: string[] = [];
    const tree = DomTestController.renderWeb(regionMenu(log));
    const region = getById("region");
    const touch = (type: string, clientX = REGION.clientX, clientY = REGION.clientY): void => {
      send(region, type, { clientX, clientY, pointerType: "touch" });
    };
    const openMenu = (): void => {
      touch("pointerdown");
      passTime(context, 600);
      // The last item is scrolled out of the panel.
      for (const [index, id] of ["copy", "rename", "delete"].entries()) {
        place(getById(`ctx-item-${id}`), 86 + index * 30, 30);
      }
      place(getById("ctx-menu").parentElement?.parentElement, 86, 60);
    };
    try {
      openMenu();
      touch("pointermove", 50, 90);
      touch("pointerup", 50, 90);
      passTime(context, 20);
      assert.deepEqual(log, ["open"], "a finger is never quite still");
      DomTestController.dispatchKey(getById("ctx-item-copy"), "Escape");
      log.length = 0;

      openMenu();
      touch("pointermove", 90, 130);
      assert.equal(focusedId(), "ctx-item-rename");
      touch("pointermove", 90, 160);
      touch("pointerup", 90, 160);
      passTime(context, 20);
      assert.deepEqual(log, ["open"], "beside the panel, the menu stays open");
      assert.equal(focusedId(), "ctx-item-rename");
      DomTestController.dispatchKey(getById("ctx-item-rename"), "Escape");
      log.length = 0;

      openMenu();
      touch("pointermove", 90, 130);
      touch("pointerup", 90, 130);
      assert.deepEqual(log, ["open", "rename", "closed by item-press"]);
    } finally {
      tree.unmount();
    }
  });

  await it("selects the item that the right button is dragged to", (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const log: string[] = [];
    const tree = DomTestController.renderWeb(regionMenu(log));
    try {
      const region = getById("region");
      pressRight(region);
      send(getById("ctx-item-copy"), "pointerup", { ...REGION, button: 2 });
      passTime(context, 20);
      assert.deepEqual(log, ["open"], "the menu may open under a pointer that rests");

      const copy = getById("ctx-item-copy");
      send(copy, "pointermove", { clientX: 200, clientY: 90 });
      send(copy, "pointerup", { clientX: 200, clientY: 90 });
      assert.deepEqual(log, ["open"], "that press is over");
      DomTestController.dispatchKey(copy, "Escape");
      log.length = 0;

      pressRight(region);
      const rename = getById("ctx-item-rename");
      send(rename, "pointermove", { clientX: 60, clientY: 130, buttons: 2 });
      send(rename, "pointerup", { clientX: 60, clientY: 130, button: 2 });
      assert.deepEqual(log, ["open", "rename", "closed by item-press"]);
    } finally {
      tree.unmount();
    }
  });

  await it("keeps the menu of the browser away from the open menu", () => {
    const log: string[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        "div",
        {
          onContextMenu: () => {
            log.push("the page");
          },
        },
        regionMenu(log),
      ),
    );
    try {
      pressRight(getById("region"));
      assert.deepEqual(log, ["open"]);
      for (const target of [getById("ctx-item-rename"), getById("ctx-menu")]) {
        const event = new MouseEvent("contextmenu", { bubbles: true, button: 2, cancelable: true });
        act(() => {
          target.dispatchEvent(event);
        });
        assert.equal(event.defaultPrevented, true);
      }
      assert.deepEqual(log, ["open"], "the menu stays, and nothing around it opens another one");
    } finally {
      tree.unmount();
    }
  });

  await it("keeps the keyboard on its item when the space around the items is pressed", () => {
    const tree = DomTestController.renderWeb(regionMenu([]));
    try {
      const area = getById("region").closest("[data-vx-holds-touch]");
      assert.ok(area !== null, "phones select no text under a held finger");
      pressRight(getById("region"));
      assert.equal(focusedId(), "ctx-item-copy");
      assert.equal(keepsFocus(getById("ctx-menu").parentElement), true);
      assert.equal(keepsFocus(getById("ctx-item-rename")), false, "an item gets the focus");
    } finally {
      tree.unmount();
    }
  });

  await it("closes with a press on its own region, and opens again where the next one is", () => {
    const log: string[] = [];
    const tree = DomTestController.renderWeb(regionMenu(log));
    try {
      const region = getById("region");
      pressRight(region);
      assert.equal(focusedId(), "ctx-item-copy");
      act(() => {
        region.focus();
      });
      pressRight(region, { clientX: 90, clientY: 20 });
      assert.deepEqual(log, ["open", "closed by outside-press", "open"]);
      assert.equal(focusedId(), "ctx-item-copy", "the keyboard is in the menu again");

      send(region, "pointerdown", { ...REGION, pointerType: "mouse" });
      assert.equal(log.at(-1), "closed by outside-press");
      assert.equal(document.body.querySelector('[role="menu"]'), null);
    } finally {
      tree.unmount();
    }
  });

  await it("keeps the keyboard on its item while the app changes the items", () => {
    const tree = DomTestController.renderWeb(regionMenu([]));
    try {
      pressRight(getById("region"));
      DomTestController.dispatchKey(getById("ctx-item-copy"), "ArrowDown");
      assert.equal(focusedId(), "ctx-item-rename");

      tree.rerender(regionMenu([], [...ITEMS]));
      DomTestController.dispatchKey(getById("ctx-item-rename"), "ArrowDown");
      assert.equal(focusedId(), "ctx-item-delete");

      const cut = { id: "cut", label: "Cut" };
      tree.rerender(regionMenu([], [cut, ...ITEMS]));
      assert.equal(getById("ctx-item-delete").getAttribute("tabindex"), "0");
      DomTestController.dispatchKey(getById("ctx-item-delete"), "ArrowUp");
      assert.equal(focusedId(), "ctx-item-rename");

      tree.rerender(regionMenu([], [cut, ...ITEMS.filter(({ id }) => id !== "rename")]));
      assert.equal(focusedId(), "ctx-item-delete", "the next item, when its own one is gone");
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
