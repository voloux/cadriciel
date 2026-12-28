import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { BaseController, BaseModel } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  CommandPalette,
  CommandPaletteController,
  CommandPaletteModel,
} from "../../../../dist/components/command-palette/index.js";

import type { CommandPaletteItem } from "../../../../dist/components/command-palette/index.js";

/** The headings and rows of the list, from top to bottom. */
function readRows(view: ReturnType<typeof DomTestController.renderWeb>): readonly string[] {
  return view
    .queryAll("[data-testid^='cmd-group-'], [role='option']")
    .map((row) =>
      row.getAttribute("role") === "option"
        ? (row.getAttribute("aria-label") ?? "")
        : `# ${row.textContent}`,
    );
}

const COMMAND_ITEMS: readonly CommandPaletteItem[] = [
  { id: "new-file", label: "New File", shortcut: "⌘N" },
  {
    id: "theme",
    label: "Switch Theme",
    children: [
      { id: "theme-light", label: "Light Theme" },
      { id: "theme-dark", label: "Dark Theme" },
    ],
  },
  { id: "settings", label: "Open Settings", shortcut: "⌘," },
];

const renderPalette = (open: boolean) =>
  createElement(
    VolouxProvider,
    { config: { preset: "elevated", motion: { reducedMotion: "instant" } } },
    createElement(CommandPalette, {
      open,
      portalDisabled: true,
      items: COMMAND_ITEMS,
      testId: "cmd-reset",
    }),
  );

function typeQuery(input: HTMLElement, query: string): void {
  assert.ok(input instanceof HTMLInputElement);
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  descriptor?.set?.call(input, query);
  const propsKey = Object.keys(input).find((key) => key.startsWith("__reactProps$"));
  assert.ok(propsKey !== undefined);
  const reactProps: unknown = Reflect.get(input, propsKey);
  assert.ok(typeof reactProps === "object" && reactProps !== null && "onChange" in reactProps);
  const { onChange } = reactProps;
  if (typeof onChange !== "function") {
    throw new TypeError("Expected onChange handler");
  }
  act(() => {
    Reflect.apply(onChange, undefined, [{ currentTarget: input, target: input }]);
  });
}

/** A search that fails with the response of a server instead of an Error. */
async function failWithResponse(): Promise<readonly CommandPaletteItem[]> {
  return new Promise((_resolve, reject) => {
    Reflect.apply(reject, undefined, [{ status: 503 }]);
  });
}

const openPalette = (): ReturnType<typeof createElement> =>
  createElement(
    VolouxProvider,
    null,
    createElement(CommandPalette, {
      open: true,
      testId: "palette",
      items: [{ id: "home", label: "Go home" }],
    }),
  );

/** What stands below the results of `openPalette`, and the room that is left below the panel. */
function readBottom(): { readonly hasHints: boolean; readonly padding: string | undefined } {
  const overlay = document.querySelector('[data-testid="palette-overlay"]');
  return {
    hasHints: document.querySelector('[data-testid="palette-footer"]') !== null,
    padding: overlay instanceof HTMLElement ? overlay.style.paddingBottom : undefined,
  };
}

await describe("CommandPalette", async () => {
  await it("supports keyboard navigation, nested sub-page stack, Backspace pop, and selection", () => {
    const selectedIds: string[] = [];
    const openChanges: boolean[] = [];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(CommandPalette, {
          open: true,
          portalDisabled: true,
          items: COMMAND_ITEMS,
          recentIds: ["settings"],
          testId: "cmd",
          onSelect: (item: CommandPaletteItem) => {
            selectedIds.push(item.id);
          },
          onOpenChange: (nextOpen: boolean) => {
            openChanges.push(nextOpen);
          },
        }),
      ),
    );

    try {
      const input = view.getByTestId("cmd-input");
      const firstRecent = view.getByTestId("cmd-item-settings");
      assert.equal(firstRecent.getAttribute("aria-selected"), "true");

      // Move down twice: index 0 (settings) -> 1 (new-file) -> 2 (theme)
      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      });
      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      });
      // Enter pushes sub-page for "theme"
      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      });

      const backButton = view.getByTestId("cmd-back");
      assert.ok(backButton.textContent.includes("Switch Theme"));
      assert.equal(view.getByTestId("cmd-item-theme-light").getAttribute("role"), "option");

      // Backspace on empty query pops sub-page
      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace", bubbles: true }));
      });
      assert.equal(view.getByTestId("cmd-item-new-file").getAttribute("role"), "option");

      // Escape closes palette
      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      });
      assert.deepEqual(openChanges, [false]);
      assert.deepEqual(selectedIds, []);
    } finally {
      view.unmount();
    }
  });

  await it("selects leaf command on Enter and supports SSR", () => {
    const selectedIds: string[] = [];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(CommandPalette, {
          open: true,
          portalDisabled: true,
          items: COMMAND_ITEMS,
          testId: "cmd-select",
          onSelect: (item: CommandPaletteItem) => {
            selectedIds.push(item.id);
          },
        }),
      ),
    );

    try {
      const input = view.getByTestId("cmd-select-input");
      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      });
      assert.deepEqual(selectedIds, ["new-file"]);
    } finally {
      view.unmount();
    }

    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(CommandPalette, {
          open: true,
          items: COMMAND_ITEMS,
          ariaLabel: "Quick actions",
        }),
      ),
    );
    assert.ok(html.includes('aria-label="Quick actions"'));
    assert.ok(html.includes("New File"));
  });

  await it("renders Kbd shortcut badges, fuzzy Highlight marks, and clear-search empty state", () => {
    const richItems: readonly CommandPaletteItem[] = [
      { id: "new-file", label: "New File", description: "Create a document", shortcut: "Cmd+K" },
      {
        id: "settings",
        label: "Open Settings",
        description: "Configure preferences",
        shortcut: "⌘,",
      },
    ];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(CommandPalette, {
          open: true,
          portalDisabled: true,
          items: richItems,
          testId: "cmd-rich",
        }),
      ),
    );

    try {
      // Kbd shortcut badges render <kbd> elements
      const shortcutBadge = view.getByTestId("cmd-rich-shortcut-new-file");
      const kbdNodes = shortcutBadge.querySelectorAll("kbd");
      assert.equal(kbdNodes.length, 2);

      // Footer navigation hints render
      const footer = view.getByTestId("cmd-rich-footer");
      assert.ok(footer.textContent.includes("Navigate"));
      assert.ok(footer.textContent.includes("Select"));
      assert.ok(footer.textContent.includes("Close"));

      // Fuzzy match highlighting renders <mark> spans
      const input = view.getByTestId("cmd-rich-input");
      assert.ok(input instanceof HTMLInputElement);
      typeQuery(input, "Set");

      const highlightedLabel = view.getByTestId("cmd-rich-highlight-label-settings");
      const marks = highlightedLabel.querySelectorAll("mark");
      assert.ok(marks.length > 0);
      assert.equal(marks[0]?.textContent, "Set");

      // Empty state with clear search button
      typeQuery(input, "zzzz-no-match");

      const emptyBox = view.getByTestId("cmd-rich-empty");
      assert.ok(emptyBox.textContent.includes('No commands match "zzzz-no-match"'));

      const clearBtn = view.getByTestId("cmd-rich-clear-search");
      act(() => {
        clearBtn.click();
      });

      assert.equal(input.value, "");
      assert.ok(view.container.querySelector('[data-testid="cmd-rich-item-new-file"]') !== null);
    } finally {
      view.unmount();
    }
  });

  await it("keeps focus in the search field when a command with children is clicked and reopens on the root page", () => {
    const view = DomTestController.renderWeb(renderPalette(true));

    try {
      const input = view.getByTestId("cmd-reset-input");
      const themeItem = view.getByTestId("cmd-reset-item-theme");
      act(() => {
        themeItem.focus();
        themeItem.click();
      });
      // The clicked row unmounts with the root page; focus must not fall back to <body>.
      assert.ok(view.query('[data-testid="cmd-reset-back"]') !== null);
      assert.equal(document.activeElement, input);

      view.rerender(renderPalette(false));
      assert.equal(view.query('[data-testid="cmd-reset-input"]'), null);

      view.rerender(renderPalette(true));
      assert.equal(view.query('[data-testid="cmd-reset-back"]'), null);
      assert.ok(view.query('[data-testid="cmd-reset-item-new-file"]') !== null);
    } finally {
      view.unmount();
    }
  });

  await it("does not call a failed search one that is loading, whatever it fails with", async () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(CommandPalette, {
          asyncDebounceMs: 0,
          items: COMMAND_ITEMS,
          onAsyncSearch: failWithResponse,
          open: true,
          portalDisabled: true,
          testId: "cmd-failed",
        }),
      ),
    );
    try {
      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 20);
        });
      });
      assert.equal(view.getByTestId("cmd-failed-error").textContent, "No results found");
    } finally {
      view.unmount();
    }
  });

  await it("leads past its rows with Tab, since the arrow keys lead through them", () => {
    const view = DomTestController.renderWeb(renderPalette(true));
    try {
      const rows = [...view.container.querySelectorAll('[role="option"]')];
      assert.ok(rows.length > 0);
      assert.deepEqual(new Set(rows.map((row) => row.getAttribute("tabindex"))), new Set(["-1"]));
    } finally {
      view.unmount();
    }
  });

  await it("ends above an open keyboard, without the hints for its keys", () => {
    const tree = DomTestController.renderWeb(createElement("main"));
    try {
      tree.rerender(openPalette());
      assert.deepEqual(readBottom(), { hasHints: true, padding: "16px" });

      tree.rerender(createElement("main"));
      const viewport = Object.assign(new EventTarget(), {
        height: (document.defaultView?.innerHeight ?? 0) - 300,
        offsetTop: 0,
        scale: 1,
      });
      for (const target of [globalThis, document.defaultView]) {
        Object.assign(target ?? {}, { visualViewport: viewport });
      }
      tree.rerender(openPalette());
      assert.deepEqual(readBottom(), { hasHints: false, padding: "316px" });
    } finally {
      for (const target of [globalThis, document.defaultView]) {
        Reflect.deleteProperty(target ?? {}, "visualViewport");
      }
      tree.unmount();
    }
  });

  await it("shows the shadow of its surface, which clips its own content", () => {
    const view = DomTestController.renderWeb(renderPalette(true));
    try {
      const dialog = view.getByTestId("cmd-reset");
      const surface = dialog.firstElementChild;
      assert.ok(surface instanceof HTMLElement);
      assert.notEqual(surface.style.boxShadow, "");
      assert.equal(surface.style.overflow, "hidden");
      assert.equal(dialog.style.overflow, "");
    } finally {
      view.unmount();
    }
  });

  await it("extends BaseModel and BaseController with FuzzyMatcher, DisclosureController, and RovingFocusController", () => {
    const model = new CommandPaletteModel({
      open: true,
      items: COMMAND_ITEMS,
      recentIds: ["settings"],
    });
    const controller = new CommandPaletteController(model);

    assert.ok(model instanceof BaseModel);
    assert.ok(controller instanceof BaseController);
    assert.equal(controller.isDisclosureOpen(), true);
    assert.equal(controller.getState().activeItemId, "settings");

    controller.handleKeyDown(
      { key: "ArrowDown", preventDefault: () => undefined },
      { inputNode: null },
    );
    assert.equal(controller.getState().activeItemId, "new-file");

    controller.changeQuery("theme");
    assert.equal(controller.getState().filteredItems.length, 1);
    assert.equal(controller.getState().filteredItems[0]?.item.id, "theme");
  });

  await it("escapes XSS payloads safely in item labels without raw HTML injection", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(CommandPalette, {
          open: true,
          portalDisabled: true,
          items: [{ id: "xss", label: '<img src=x onerror="alert(1)">' }],
        }),
      ),
    );
    assert.equal(html.includes("<img src=x"), false);
    assert.ok(html.includes("&lt;img"));
  });

  await it("shows a group's header above the rows that stay in it, not above recent ones", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(CommandPalette, {
          open: true,
          portalDisabled: true,
          items: [
            { id: "open", label: "Open file", group: "Files" },
            { id: "save", label: "Save file", group: "Files" },
            { id: "theme", label: "Switch theme", group: "View" },
          ],
          recentIds: ["save"],
          testId: "cmd",
        }),
      ),
    );
    try {
      const headers = [...view.container.querySelectorAll("[data-testid^='cmd-group-']")];
      assert.deepEqual(
        headers.map((header) => header.textContent),
        ["Files", "View"],
      );
      const [files] = headers;
      const order = (testId: string): number =>
        files?.compareDocumentPosition(view.getByTestId(testId)) ?? 0;
      assert.equal(order("cmd-item-save"), Node.DOCUMENT_POSITION_PRECEDING);
      assert.equal(order("cmd-item-open"), Node.DOCUMENT_POSITION_FOLLOWING);
    } finally {
      view.unmount();
    }
  });

  await it("lists each group once, those with the best results first", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(CommandPalette, {
          open: true,
          portalDisabled: true,
          items: [
            { id: "usage", label: "Show disk usage", group: "View" },
            { id: "open", label: "Open file", group: "Files" },
            { id: "samples", label: "Samples", group: "View" },
            { id: "save", label: "Save", group: "Files" },
            { id: "all", label: "Close and save all files", group: "Files" },
          ],
          testId: "cmd",
        }),
      ),
    );
    const input = view.getByTestId("cmd-input");
    try {
      assert.deepEqual(readRows(view), [
        "# View",
        "Show disk usage",
        "Samples",
        "# Files",
        "Open file",
        "Save",
        "Close and save all files",
      ]);

      typeQuery(input, "sa");
      // In the test DOM, React reports the typed text once more with the next key.
      DomTestController.dispatchKey(input, "Shift");
      const rows = readRows(view);
      assert.deepEqual(rows, [
        "# Files",
        "Save",
        "Close and save all files",
        "# View",
        "Samples",
        "Show disk usage",
      ]);

      const reached = rows.flatMap((row) => {
        if (row.startsWith("#")) {
          return [];
        }
        const id = input.getAttribute("aria-activedescendant") ?? "";
        DomTestController.dispatchKey(input, "ArrowDown");
        return [document.getElementById(id)?.getAttribute("aria-label")];
      });
      assert.deepEqual(
        reached,
        rows.filter((row) => !row.startsWith("#")),
        "the arrow keys follow what is on the screen",
      );
    } finally {
      view.unmount();
    }
  });

  await it("shows a group's header once in the results of a search, also with a recent row", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(CommandPalette, {
          open: true,
          portalDisabled: true,
          items: [
            { id: "save", label: "Save file", group: "Files" },
            { id: "sort", label: "Save files as", group: "Files" },
            { id: "theme", label: "Switch theme", group: "View" },
          ],
          recentIds: ["save"],
          testId: "cmd",
        }),
      ),
    );
    try {
      typeQuery(view.getByTestId("cmd-input"), "save");
      const headers = [...view.container.querySelectorAll("[data-testid^='cmd-group-']")];
      assert.deepEqual(
        headers.map((header) => header.textContent),
        ["Files"],
      );
      assert.equal(view.queryAll("[role='option']").length, 2);
    } finally {
      view.unmount();
    }
  });
});
