import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  DropdownMenu,
  DropdownMenuController,
  DropdownMenuModel,
  DropdownMenuOriginStyleResolver,
  DropdownMenuPanelController,
  buildFocusableMenuMap,
} from "../../../../dist/components/dropdown-menu/index.js";

import type { ReactElement } from "react";

const SAMPLE_ITEMS = [
  { id: "hdr-file", type: "header" as const, label: "File" },
  { id: "new", label: "New Document", shortcut: "⌘N" },
  { id: "autosave", type: "checkbox" as const, label: "Auto Save", checked: true },
  { id: "sep-1", type: "separator" as const },
  {
    id: "export",
    label: "Export",
    children: [
      { id: "export-pdf", label: "Export as PDF" },
      { id: "export-csv", label: "Export as CSV" },
    ],
  },
  { id: "theme-dark", type: "radio" as const, label: "Dark Theme", checked: true },
  { id: "delete", label: "Delete", tone: "danger" as const },
];

/** A menu with some of the sample items, in a new array each time. */
const viewMenu = (ids: readonly string[]): ReactElement =>
  createElement(
    VolouxProvider,
    null,
    createElement(DropdownMenu, {
      trigger: createElement("span", null, "View"),
      items: SAMPLE_ITEMS.filter(({ id }) => ids.includes(id)),
      testId: "view",
    }),
  );

/** An element of the page, also inside of a portal. */
const getById = (testId: string): HTMLElement => {
  const element = document.body.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  assert.ok(element !== null, testId);
  return element;
};

const fileMenu = (open: boolean): ReactElement =>
  createElement(
    VolouxProvider,
    null,
    createElement(DropdownMenu, {
      items: SAMPLE_ITEMS,
      open,
      testId: "file",
      trigger: createElement("span", null, "File"),
    }),
  );

/** How the panel of `fileMenu` and that of its submenu move. */
const readPanelAnimations = (): readonly string[] =>
  ["file-menu", "file-menu-submenu-export"].map(
    (testId) => getById(testId).parentElement?.style.animation.split(" ")[0] ?? "",
  );

const pressKeyOnFocused = (key: string): void => {
  const focused = document.activeElement;
  assert.ok(focused instanceof HTMLElement);
  DomTestController.dispatchKey(focused, key);
};

const focusedId = (): string | null | undefined =>
  document.activeElement?.getAttribute("data-testid")?.replace("view-menu-item-", "");

/** Whether a press on an element leaves the focus where it is. */
const keepsFocus = (target: Element | null | undefined): boolean => {
  const event = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
  act(() => {
    target?.dispatchEvent(event);
  });
  return event.defaultPrevented;
};

await describe("DropdownMenu", async () => {
  await it("opens menu, renders headers, shortcuts, checkbox/radio items, and selects an item", () => {
    const selected: string[] = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DropdownMenu, {
          trigger: createElement("span", null, "Actions"),
          items: SAMPLE_ITEMS,
          testId: "file-menu",
          onSelect: (id: string) => {
            selected.push(id);
          },
        }),
      ),
    );

    try {
      const trigger = tree.getByTestId("file-menu-trigger");
      assert.equal(trigger.getAttribute("aria-expanded"), "false");
      assert.equal(trigger.getAttribute("aria-haspopup"), "menu");

      act(() => {
        trigger.click();
      });
      assert.equal(trigger.getAttribute("aria-expanded"), "true");

      const menu = document.body.querySelector<HTMLElement>('[data-testid="file-menu-menu"]');
      assert.ok(menu !== null);
      assert.equal(menu.getAttribute("role"), "menu");
      assert.ok(menu.textContent.includes("File"));
      assert.ok(menu.textContent.includes("⌘N"));

      const checkboxItem = document.body.querySelector<HTMLElement>(
        '[data-testid="file-menu-menu-item-autosave"]',
      );
      assert.ok(checkboxItem !== null);
      assert.equal(checkboxItem.getAttribute("role"), "menuitemcheckbox");
      assert.equal(checkboxItem.getAttribute("aria-checked"), "true");

      const radioItem = document.body.querySelector<HTMLElement>(
        '[data-testid="file-menu-menu-item-theme-dark"]',
      );
      assert.ok(radioItem !== null);
      assert.equal(radioItem.getAttribute("role"), "menuitemradio");
      assert.equal(radioItem.getAttribute("aria-checked"), "true");

      const newItem = document.body.querySelector<HTMLElement>(
        '[data-testid="file-menu-menu-item-new"]',
      );
      assert.ok(newItem !== null);
      assert.equal(newItem.getAttribute("role"), "menuitem");

      act(() => {
        newItem.click();
      });
      assert.deepEqual(selected, ["new"]);
      assert.equal(trigger.getAttribute("aria-expanded"), "false");
    } finally {
      tree.unmount();
    }
  });

  await it("opens nested submenus, supports keyboard traversal, typeahead, and Escape dismiss", () => {
    const selected: string[] = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(DropdownMenu, {
          trigger: createElement("span", null, "Menu"),
          items: SAMPLE_ITEMS,
          defaultOpen: true,
          testId: "kb-menu",
          onSelect: (id: string) => {
            selected.push(id);
          },
        }),
      ),
    );

    try {
      const menu = document.body.querySelector<HTMLElement>('[data-testid="kb-menu-menu"]');
      assert.ok(menu !== null);

      act(() => {
        menu.dispatchEvent(new KeyboardEvent("keydown", { key: "e", bubbles: true }));
      });
      act(() => {
        menu.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });

      const submenu = document.body.querySelector<HTMLElement>(
        '[data-testid="kb-menu-menu-submenu-export"]',
      );
      assert.ok(submenu !== null);
      assert.equal(submenu.getAttribute("role"), "menu");

      const pdfItem = document.body.querySelector<HTMLElement>(
        '[data-testid="kb-menu-menu-submenu-export-item-export-pdf"]',
      );
      assert.ok(pdfItem !== null);
      act(() => {
        pdfItem.click();
      });
      assert.deepEqual(selected, ["export-pdf"]);

      const trigger = tree.getByTestId("kb-menu-trigger");
      act(() => {
        trigger.click();
      });
      const reopened = document.body.querySelector<HTMLElement>('[data-testid="kb-menu-menu"]');
      assert.ok(reopened !== null);
      act(() => {
        reopened.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      });
      assert.equal(trigger.getAttribute("aria-expanded"), "false");
    } finally {
      tree.unmount();
    }
  });

  await it("draws submenus beside the panel, which scrolls and would cut them off", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(DropdownMenu, {
          trigger: "Menu",
          items: SAMPLE_ITEMS,
          defaultOpen: true,
          testId: "deep",
        }),
      ),
    );
    try {
      const menu = document.body.querySelector<HTMLElement>('[data-testid="deep-menu"]');
      assert.ok(menu !== null);
      DomTestController.dispatchKey(menu, "e");
      DomTestController.dispatchKey(menu, "ArrowRight");
      const submenu = document.body.querySelector<HTMLElement>(
        '[data-testid="deep-menu-submenu-export"]',
      );
      assert.ok(submenu !== null);
      assert.ok(!menu.contains(submenu));
      // Still a part of the same popup, so that a press on it does not close the menu.
      assert.ok(menu.closest('[data-vx-portal="true"]')?.contains(submenu) === true);
    } finally {
      tree.unmount();
    }
  });

  await it("takes its open submenus along when it goes away", () => {
    const tree = DomTestController.renderWeb(fileMenu(true));
    // Test pages take no time for animations otherwise.
    Object.defineProperty(navigator, "userAgent", { configurable: true, value: "Chrome/134" });
    try {
      act(() => {
        getById("file-menu-item-export").click();
      });
      assert.deepEqual(readPanelAnimations(), ["vx-scale-in", "vx-scale-in"]);
      tree.rerender(fileMenu(false));
      assert.deepEqual(readPanelAnimations(), ["vx-scale-out", "vx-scale-out"]);
    } finally {
      tree.unmount();
    }
  });

  await it("renders trigger in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(DropdownMenu, {
          trigger: createElement("span", null, "More"),
          items: SAMPLE_ITEMS,
        }),
      ),
    );
    assert.ok(html.includes('aria-haspopup="menu"'));
    assert.ok(html.includes("More"));
  });

  await it("focuses items, accumulates typeahead, activates once on Enter, and returns focus to the trigger", () => {
    const selected: string[] = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DropdownMenu, {
          trigger: createElement("span", null, "Actions"),
          items: [
            { id: "edit", label: "Edit" },
            { id: "export", label: "Export" },
            { id: "exit", label: "Exit" },
          ],
          testId: "focus-menu",
          onSelect: (id: string) => {
            selected.push(id);
          },
        }),
      ),
    );

    try {
      const trigger = tree.getByTestId("focus-menu-trigger");
      act(() => {
        trigger.focus();
        trigger.click();
      });
      assert.equal(
        document.activeElement,
        document.body.querySelector('[data-testid="focus-menu-menu-item-edit"]'),
      );

      pressKeyOnFocused("ArrowDown");
      assert.equal(
        document.activeElement,
        document.body.querySelector('[data-testid="focus-menu-menu-item-export"]'),
      );
      pressKeyOnFocused("Home");

      pressKeyOnFocused("e");
      pressKeyOnFocused("x");
      pressKeyOnFocused("i");
      const exitItem = document.body.querySelector('[data-testid="focus-menu-menu-item-exit"]');
      assert.ok(exitItem !== null);
      assert.equal(document.activeElement, exitItem);

      pressKeyOnFocused("Enter");
      assert.deepEqual(selected, ["exit"]);
      assert.equal(trigger.getAttribute("aria-expanded"), "false");
      assert.equal(document.activeElement, trigger);
    } finally {
      tree.unmount();
    }
  });

  await it("gives the focus back to its trigger after every kind of item", () => {
    const tree = DomTestController.renderWeb(viewMenu(["new", "autosave", "theme-dark"]));
    try {
      const trigger = getById("view-trigger");
      for (const id of ["new", "autosave", "theme-dark"]) {
        act(() => {
          trigger.focus();
          trigger.click();
        });
        act(() => {
          getById(`view-menu-item-${id}`).click();
        });
        assert.equal(trigger.getAttribute("aria-expanded"), "false");
        assert.ok(document.activeElement === trigger, id);
      }
    } finally {
      tree.unmount();
    }
  });

  await it("keeps the keyboard on its item when the space around the items is pressed", () => {
    const tree = DomTestController.renderWeb(viewMenu(["new", "delete"]));
    try {
      act(() => {
        getById("view").querySelector("button")?.click();
      });
      assert.equal(focusedId(), "new");
      assert.equal(keepsFocus(getById("view-menu").parentElement), true);
      assert.equal(keepsFocus(getById("view-menu-item-delete")), false, "an item gets the focus");
    } finally {
      tree.unmount();
    }
  });

  await it("keeps the keyboard on its item while the app changes the items", () => {
    const tree = DomTestController.renderWeb(viewMenu(["new", "autosave", "delete"]));
    try {
      act(() => {
        getById("view-trigger").click();
      });
      pressKeyOnFocused("ArrowDown");
      assert.equal(focusedId(), "autosave");

      tree.rerender(viewMenu(["new", "autosave", "delete"]));
      pressKeyOnFocused("ArrowDown");
      assert.equal(focusedId(), "delete");

      tree.rerender(viewMenu(["new", "autosave", "theme-dark", "delete"]));
      assert.equal(getById("view-menu-item-delete").getAttribute("tabindex"), "0");
      pressKeyOnFocused("ArrowUp");
      assert.equal(focusedId(), "theme-dark");

      tree.rerender(viewMenu(["new", "autosave", "delete"]));
      assert.equal(focusedId(), "delete", "the next item, when its own one is gone");
    } finally {
      tree.unmount();
    }
  });

  await it("manages disclosure, focus map, and origin via DropdownMenuModel and controllers", () => {
    const model = new DropdownMenuModel(false);
    const controller = new DropdownMenuController(model);
    const selected: string[] = [];
    controller.syncOptions({
      disabled: false,
      onSelect: (id) => {
        selected.push(id);
      },
    });

    assert.equal(controller.isMenuOpen(), false);
    controller.toggleMenu();
    assert.equal(controller.isMenuOpen(), true);
    controller.selectItem({ id: "new", label: "New" });
    assert.deepEqual(selected, ["new"]);
    assert.equal(controller.isMenuOpen(), false);

    const map = buildFocusableMenuMap(SAMPLE_ITEMS);
    assert.equal(map.focusableToItemIndex.length, 5);
    assert.equal(DropdownMenuPanelController.resolveMenuItemRole("checkbox"), "menuitemcheckbox");
    assert.equal(
      DropdownMenuOriginStyleResolver.resolve({ placement: "bottom-end", isRtl: false }),
      "top right",
    );
  });
});
