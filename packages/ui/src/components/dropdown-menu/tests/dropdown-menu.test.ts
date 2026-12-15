import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { VolouxProvider } from "@voloux/surface";
import { renderSsr, renderWeb } from "@voloux/test-utils";

import { DropdownMenu } from "../../../../dist/components/dropdown-menu/index.js";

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

await describe("DropdownMenu", async () => {
  await it("opens menu, renders headers, shortcuts, checkbox/radio items, and selects an item", () => {
    const selected: string[] = [];

    const tree = renderWeb(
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

      const menu = tree.getByTestId("file-menu-menu");
      assert.equal(menu.getAttribute("role"), "menu");
      assert.ok(menu.textContent.includes("File"));
      assert.ok(menu.textContent.includes("⌘N"));

      const checkboxItem = tree.getByTestId("file-menu-menu-item-autosave");
      assert.equal(checkboxItem.getAttribute("role"), "menuitemcheckbox");
      assert.equal(checkboxItem.getAttribute("aria-checked"), "true");

      const radioItem = tree.getByTestId("file-menu-menu-item-theme-dark");
      assert.equal(radioItem.getAttribute("role"), "menuitemradio");
      assert.equal(radioItem.getAttribute("aria-checked"), "true");

      const newItem = tree.getByTestId("file-menu-menu-item-new");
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

    const tree = renderWeb(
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
      const menu = tree.getByTestId("kb-menu-menu");

      // Jump via typeahead to "Export"
      act(() => {
        menu.dispatchEvent(new KeyboardEvent("keydown", { key: "e", bubbles: true }));
      });
      act(() => {
        menu.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });

      const submenu = tree.getByTestId("kb-menu-menu-submenu-export");
      assert.equal(submenu.getAttribute("role"), "menu");

      const pdfItem = tree.getByTestId("kb-menu-menu-submenu-export-item-export-pdf");
      act(() => {
        pdfItem.click();
      });
      assert.deepEqual(selected, ["export-pdf"]);

      // Reopen and dismiss via Escape
      const trigger = tree.getByTestId("kb-menu-trigger");
      act(() => {
        trigger.click();
      });
      const reopened = tree.getByTestId("kb-menu-menu");
      act(() => {
        reopened.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      });
      assert.equal(trigger.getAttribute("aria-expanded"), "false");
    } finally {
      tree.unmount();
    }
  });

  await it("renders trigger in SSR", () => {
    const html = renderSsr(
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
});
