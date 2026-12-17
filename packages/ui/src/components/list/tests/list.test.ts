import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { List, ListController, ListModel } from "../../../../dist/components/list/index.js";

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
});
