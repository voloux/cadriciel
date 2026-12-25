import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  List,
  ListController,
  ListModel,
  ListStyleResolver,
} from "../../../../dist/components/list/index.js";

import type { ReactElement } from "react";

import type { ListProps } from "../../../../dist/components/list/index.js";

function createRows(count: number): readonly string[] {
  return Array.from({ length: count }, (_unused, index) => `row-${String(index)}`);
}

function listOf(props: Partial<ListProps<string>>): ReactElement {
  return createElement(
    VolouxProvider,
    null,
    createElement(List<string>, {
      getItemKey: (item) => item,
      renderItem: (item) => createElement("span", null, item),
      testId: "list",
      ...props,
    }),
  );
}

function focusedText(): string | undefined {
  return document.activeElement?.textContent;
}

function pressFocused(key: string, options?: { readonly shiftKey?: boolean }): void {
  const focused = document.activeElement;
  assert.ok(focused instanceof HTMLElement);
  DomTestController.dispatchKey(focused, key, options);
}

function tabStopTexts(container: HTMLElement): ReadonlyArray<string | null> {
  return Array.from(
    container.querySelectorAll('[role="option"][tabindex="0"]'),
    (row) => row.textContent,
  );
}

function firstRowStyle(count: number, config?: { readonly baseSize: number }): CSSStyleDeclaration {
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: { typography: { fontFamily: { sans: ["Inter"] }, baseSize: 16, ...config } } },
      createElement(List<string>, {
        items: createRows(count),
        renderItem: (item) => item,
        testId: "list",
      }),
    ),
  );
  try {
    return tree.getByTestId("list-item-0").style;
  } finally {
    tree.unmount();
  }
}

function scrollHeights(input: {
  readonly explicitViewportHeight?: number;
  readonly style?: { readonly height: string };
}): readonly unknown[] {
  const { height, maxHeight } = ListStyleResolver.resolveScrollStyle({
    isHorizontal: false,
    viewportHeight: 320,
    ...input,
  });
  return [height, maxHeight];
}

await describe("List", async () => {
  await it("virtualizes large collections via ViewportWindowController.createVirtualWindow and triggers onRefresh", () => {
    const items = Array.from({ length: 120 }, (_unused, i) => ({
      id: `row-${String(i)}`,
      label: `Row ${String(i)}`,
    }));
    let refreshCount = 0;

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(List<{ readonly id: string; readonly label: string }>, {
          items,
          itemHeight: 40,
          viewportHeight: 160,
          overscan: 2,
          inset: true,
          ariaLabel: "Virtualized items",
          testId: "v-list",
          getItemKey: (item) => item.id,
          onRefresh: () => {
            refreshCount += 1;
          },
          renderItem: (item) => createElement("span", null, item.label),
        }),
      ),
    );

    try {
      const listEl = tree.getByTestId("v-list-list");
      assert.equal(listEl.getAttribute("role"), "list");
      const renderedRows = listEl.querySelectorAll('[role="listitem"]');
      // viewport 160 / 40 = 4 visible + 2 overscan = 6 rows (far fewer than 120)
      assert.ok(renderedRows.length > 0 && renderedRows.length < 15);
      assert.ok(tree.getByTestId("v-list-item-0").textContent.includes("Row 0"));

      const refreshBtn = tree.getByTestId("v-list-refresh");
      act(() => {
        refreshBtn.click();
      });
      assert.equal(refreshCount, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("windows a horizontal list by its measured width, including RTL scroll offsets", () => {
    const items = Array.from({ length: 200 }, (_unused, i) => ({
      id: `col-${String(i)}`,
      label: `Col ${String(i)}`,
    }));
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", layout: { direction: "rtl" } } },
        createElement(List<{ readonly id: string; readonly label: string }>, {
          items,
          horizontal: true,
          itemHeight: 50,
          viewportHeight: 80,
          overscan: 2,
          testId: "h-list",
          getItemKey: (item) => item.id,
          renderItem: (item) => createElement("span", null, item.label),
        }),
      ),
    );

    try {
      const scroller = tree.getByTestId("h-list");
      // RTL scrollers report negative scrollLeft; the viewport is 600px wide, not 80.
      Object.defineProperty(scroller, "scrollLeft", { value: -1000, configurable: true });
      Object.defineProperty(scroller, "clientWidth", { value: 600, configurable: true });
      Object.defineProperty(scroller, "scrollWidth", { value: 10_000, configurable: true });
      act(() => {
        scroller.dispatchEvent(new Event("scroll"));
      });

      const first = tree.getByTestId("h-list-item-20");
      assert.equal(first.getAttribute("aria-posinset"), "21");
      assert.equal(first.getAttribute("aria-setsize"), "200");
      assert.ok(tree.container.querySelector('[data-testid="h-list-item-31"]') !== null);
      assert.equal(tree.container.querySelector('[data-testid="h-list-item-0"]'), null);
    } finally {
      tree.unmount();
    }
  });

  await it("renders sticky section headers in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(List<string>, {
          sections: [
            { id: "pinned", title: "Pinned", items: ["Roadmap", "Design spec"] },
            { id: "recent", title: "Recent", items: ["Sprint notes"] },
          ],
          renderItem: (item) => createElement("span", null, item),
          testId: "sec-list",
        }),
      ),
    );

    assert.ok(html.includes('role="list"'));
    assert.ok(html.includes('role="listitem"'));
    assert.ok(html.includes("Pinned"));
    assert.ok(html.includes("Roadmap"));
    assert.ok(html.includes("Recent"));
  });

  await it("manages virtual window, selection, and roving focus via ListModel and ListController", () => {
    const keys = Array.from({ length: 50 }, (_unused, idx) => `k-${String(idx)}`);
    const model = new ListModel({
      itemKeys: keys,
      totalCount: keys.length,
      itemHeight: 40,
      viewportHeight: 160,
      overscan: 2,
      horizontal: false,
    });
    const controller = new ListController(model);
    let endReachedCalls = 0;

    assert.equal(controller.getState().virtualWindow.startIndex, 0);
    assert.equal(controller.moveFocus("ArrowDown"), 1);
    assert.deepEqual(controller.selectItem("k-1"), ["k-1"]);
    assert.deepEqual(controller.getSelectionController().getSelectedIds(), ["k-1"]);

    controller.handleScroll(
      {
        offsetX: 0,
        offsetY: 1840,
        contentWidth: 300,
        contentHeight: 2000,
        viewportWidth: 300,
        viewportHeight: 160,
      },
      {
        isHorizontal: false,
        endReachedThreshold: 48,
        onEndReached: () => {
          endReachedCalls += 1;
        },
      },
    );
    assert.equal(endReachedCalls, 1);
    assert.ok(controller.getState().virtualWindow.endIndex === 49);
  });

  await it("supports multiple selectionMode with Mod+A select-all", () => {
    const selectedLists: Array<readonly string[]> = [];
    interface SimpleListItem {
      readonly id: string;
      readonly title: string;
    }

    const listTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(List<SimpleListItem>, {
          testId: "sel-list",
          items: [
            { id: "a", title: "Alpha" },
            { id: "b", title: "Beta" },
            { id: "c", title: "Gamma" },
          ],
          getItemKey: (item) => item.id,
          selectionMode: "multiple",
          onSelectionChange: (keys) => {
            selectedLists.push(keys);
          },
          renderItem: (item) => createElement("span", null, item.title),
        }),
      ),
    );

    try {
      const firstItem =
        listTree.query('[role="option"]') ??
        listTree.query('[role="listitem"]') ??
        listTree.getByTestId("sel-list");
      DomTestController.dispatchKey(firstItem, "a", { metaKey: true });
      assert.equal(selectedLists.length, 1);
      assert.deepEqual(selectedLists[0], ["a", "b", "c"]);
    } finally {
      listTree.unmount();
    }
  });

  await it("moves the focus to rows of a long list that were not rendered yet", () => {
    const tree = DomTestController.renderWeb(
      listOf({ items: createRows(200), selectionMode: "single" }),
    );
    try {
      tree.getByTestId("list-item-0").focus();
      pressFocused("End");
      assert.equal(focusedText(), "row-199");
      pressFocused("ArrowUp");
      assert.equal(focusedText(), "row-198");
      pressFocused("Home");
      assert.equal(focusedText(), "row-0");
      assert.equal(tabStopTexts(tree.container).join(","), "row-0");
    } finally {
      tree.unmount();
    }
  });

  await it("goes on from the row that was pressed", () => {
    const tree = DomTestController.renderWeb(
      listOf({ items: createRows(12), selectionMode: "single" }),
    );
    try {
      tree.getByTestId("list-item-5").focus();
      pressFocused("ArrowDown");
      assert.equal(focusedText(), "row-6");
    } finally {
      tree.unmount();
    }
  });

  await it("keeps one row in reach of the Tab key while its rows change", () => {
    const tree = DomTestController.renderWeb(listOf({ items: [], selectionMode: "single" }));
    try {
      tree.rerender(listOf({ items: createRows(9), selectionMode: "single" }));
      assert.deepEqual(tabStopTexts(tree.container), ["row-0"]);

      tree.getByTestId("list-item-7").focus();
      tree.rerender(listOf({ items: ["new", ...createRows(9)], selectionMode: "single" }));
      assert.deepEqual(tabStopTexts(tree.container), ["row-7"]);
      assert.equal(focusedText(), "row-7");

      tree.rerender(listOf({ items: createRows(3), selectionMode: "single" }));
      assert.deepEqual(tabStopTexts(tree.container), ["row-2"]);
    } finally {
      tree.unmount();
    }
  });

  await it("is entered at its selected row, even when that row is out of view", () => {
    const tree = DomTestController.renderWeb(
      listOf({ items: createRows(200), selectionMode: "single", selectedKeys: ["row-150"] }),
    );
    try {
      assert.deepEqual(tabStopTexts(tree.container), ["row-150"]);
      assert.equal(tree.container.querySelector('[data-testid="list-item-120"]'), null);
    } finally {
      tree.unmount();
    }
  });

  await it("selects rows in sections and moves across them", () => {
    const selections: Array<readonly string[]> = [];
    const tree = DomTestController.renderWeb(
      listOf({
        sections: [
          { id: "pinned", title: "Pinned", items: ["Roadmap", "Design spec"] },
          { id: "recent", title: "Recent", items: ["Sprint notes"] },
        ],
        selectionMode: "multiple",
        onSelectionChange: (keys) => {
          selections.push(keys);
        },
      }),
    );
    try {
      const listbox = tree.getByTestId("list-list");
      assert.equal(listbox.getAttribute("role"), "listbox");
      assert.equal(listbox.getAttribute("aria-multiselectable"), "true");
      const groupNames = Array.from(listbox.querySelectorAll('[role="group"]'), (group) => {
        const labelId = group.getAttribute("aria-labelledby");
        return labelId === null ? null : document.getElementById(labelId)?.textContent;
      });
      assert.deepEqual(groupNames, ["Pinned", "Recent"]);

      tree.getByTestId("list-item-1").focus();
      pressFocused("ArrowDown");
      assert.equal(focusedText(), "Sprint notes");
      pressFocused(" ");
      assert.deepEqual(selections, [["Sprint notes"]]);
      assert.equal(tree.getByTestId("list-item-2").getAttribute("aria-selected"), "true");
    } finally {
      tree.unmount();
    }
  });

  await it("leaves keys and presses to the controls inside of its rows", () => {
    let removed = 0;
    let selected = 0;
    const tree = DomTestController.renderWeb(
      listOf({
        items: createRows(3),
        selectionMode: "multiple",
        onSelectionChange: () => {
          selected += 1;
        },
        renderItem: (item) =>
          createElement(
            "button",
            {
              onClick: () => {
                removed += 1;
              },
            },
            `Remove ${item}`,
          ),
      }),
    );
    try {
      const button = tree.getByTestId("list-item-1").querySelector("button");
      assert.ok(button !== null);
      button.focus();
      act(() => {
        button.click();
      });
      const enter = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: "Enter" });
      act(() => {
        button.dispatchEvent(enter);
      });
      assert.equal(removed, 1);
      assert.equal(selected, 0);
      assert.equal(enter.defaultPrevented, false);
      act(() => {
        tree.getByTestId("list-item-1").click();
      });
      assert.equal(selected, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("lets the rows of short lists grow and gives those of long lists one height", () => {
    assert.equal(firstRowStyle(50).minHeight, "48px");
    assert.equal(firstRowStyle(50).height, "");
    assert.equal(firstRowStyle(51).height, "48px");
    assert.ok(Number.parseFloat(firstRowStyle(5, { baseSize: 22 }).minHeight) > 48);
  });

  await it("is as tall as its rows unless it is given a height", () => {
    assert.deepEqual(scrollHeights({}), [undefined, 320]);
    assert.deepEqual(scrollHeights({ explicitViewportHeight: 320 }), [320, undefined]);
    assert.deepEqual(scrollHeights({ style: { height: "100%" } }), ["100%", undefined]);
  });

  await it("follows the reading direction in horizontal lists only", () => {
    assert.equal(ListController.resolveMoveKey("ArrowLeft", true, false), "ArrowLeft");
    assert.equal(ListController.resolveMoveKey("ArrowLeft", true, true), "ArrowRight");
    assert.equal(ListController.resolveMoveKey("ArrowDown", true, false), null);
    assert.equal(ListController.resolveMoveKey("ArrowLeft", false, false), null);
    assert.equal(ListController.resolveMoveKey("ArrowDown", false, true), "ArrowDown");
  });
});
