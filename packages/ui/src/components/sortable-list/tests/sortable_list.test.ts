import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  SortableList,
  SortableListController,
  SortableListModel,
} from "../../../../dist/components/sortable-list/index.js";

import type { ReactElement } from "react";

import type { SortableItem } from "../../../../dist/components/sortable-list/index.js";

const INITIAL_ITEMS: readonly SortableItem[] = [
  { id: "a", label: "Priority Alpha", description: "First item" },
  { id: "b", label: "Priority Beta" },
  { id: "c", label: "Priority Gamma" },
];

/** Drags the first item of a list with two rows, `a b` and `c d`, and returns the new order. */
function dropFirstItemAt(clientX: number, clientY: number, direction: "ltr" | "rtl"): string {
  let order = "abcd";
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: { preset: "soft", layout: { direction } } },
      createElement(SortableList, {
        items: ["a", "b", "c", "d"].map((id) => ({ id, label: id })),
        orientation: "horizontal",
        onReorder: (nextItems: readonly SortableItem[]) => {
          order = nextItems.map((item) => item.id).join("");
        },
        testId: "rows",
      }),
    ),
  );
  try {
    for (const [index, id] of ["a", "b", "c", "d"].entries()) {
      const column = direction === "rtl" ? 1 - (index % 2) : index % 2;
      const top = index < 2 ? 0 : 50;
      const left = column * 110;
      Reflect.set(tree.getByTestId(`rows-item-${id}`), "getBoundingClientRect", () => ({
        left,
        right: left + 100,
        top,
        bottom: top + 40,
      }));
    }
    const dragged = tree.getByTestId("rows-item-a");
    for (const [kind, x, y] of [
      ["pointerdown", 20, 20],
      ["pointermove", clientX, clientY],
      ["pointerup", clientX, clientY],
    ] as const) {
      act(() => {
        dragged.dispatchEvent(new MouseEvent(kind, { clientX: x, clientY: y, bubbles: true }));
      });
    }
    return order;
  } finally {
    tree.unmount();
  }
}

await describe("SortableList", async () => {
  await it("drops items into any row of a horizontal list", () => {
    assert.equal(dropFirstItemAt(200, 20, "ltr"), "bacd");
    assert.equal(dropFirstItemAt(10, 70, "ltr"), "bacd");
    assert.equal(dropFirstItemAt(90, 70, "ltr"), "bcad");
    // Below the last row, that one counts.
    assert.equal(dropFirstItemAt(200, 300, "ltr"), "bcda");
    assert.equal(dropFirstItemAt(120, 70, "rtl"), "bcad");
    assert.equal(dropFirstItemAt(10, 70, "rtl"), "bcda");
  });

  await it("reorders via move-up/move-down buttons and keyboard arrows with live region announcement", () => {
    const history: Array<readonly string[]> = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(SortableList, {
          items: INITIAL_ITEMS,
          onReorder: (nextItems: readonly SortableItem[]) => {
            history.push(nextItems.map((item) => item.id));
          },
          testId: "rank",
        }),
      ),
    );

    try {
      const list = tree.getByTestId("rank");
      assert.equal(list.tagName.toLowerCase(), "ol");

      // First item cannot move up, last item cannot move down
      assert.equal(tree.getByTestId("rank-move-up-a").getAttribute("disabled"), "");
      assert.equal(tree.getByTestId("rank-move-down-c").getAttribute("disabled"), "");

      // Move second item up via button
      act(() => {
        tree.getByTestId("rank-move-up-b").click();
      });
      assert.deepEqual(history[0], ["b", "a", "c"]);
      assert.ok(
        tree
          .getByTestId("rank-live")
          .textContent.includes('Moved "Priority Beta" to position 1 of 3'),
      );

      // Move first item down via ArrowDown key
      const firstItem = tree.getByTestId("rank-item-a");
      act(() => {
        firstItem.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      });
      assert.deepEqual(history[1], ["b", "a", "c"]);
      assert.ok(
        tree
          .getByTestId("rank-live")
          .textContent.includes('Moved "Priority Alpha" to position 2 of 3'),
      );
    } finally {
      tree.unmount();
    }
  });

  await it("drops a dragged item at the slot under the pointer and keeps move buttons clickable", () => {
    const history: Array<{
      readonly ids: readonly string[];
      readonly from: number;
      readonly to: number;
    }> = [];

    let items: readonly SortableItem[] = INITIAL_ITEMS;
    const renderList = (): ReactElement =>
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(SortableList, {
          items,
          onReorder: (nextItems: readonly SortableItem[], fromIndex: number, toIndex: number) => {
            history.push({ ids: nextItems.map((item) => item.id), from: fromIndex, to: toIndex });
            items = nextItems;
          },
          testId: "drag",
        }),
      );

    const tree = DomTestController.renderWeb(renderList());

    try {
      const rows = [
        { id: "a", top: 0, bottom: 40 },
        { id: "b", top: 50, bottom: 90 },
        { id: "c", top: 100, bottom: 140 },
      ];
      for (const row of rows) {
        Reflect.set(tree.getByTestId(`drag-item-${row.id}`), "getBoundingClientRect", () => ({
          left: 0,
          right: 200,
          top: row.top,
          bottom: row.bottom,
        }));
      }

      // Grab "a" in its top half and release between "b" and "c": it must land at index 1.
      const itemA = tree.getByTestId("drag-item-a");
      act(() => {
        itemA.dispatchEvent(
          new MouseEvent("pointerdown", { clientX: 20, clientY: 10, bubbles: true }),
        );
      });
      act(() => {
        itemA.dispatchEvent(
          new MouseEvent("pointermove", { clientX: 20, clientY: 75, bubbles: true }),
        );
      });
      act(() => {
        itemA.dispatchEvent(
          new MouseEvent("pointerup", { clientX: 20, clientY: 75, bubbles: true }),
        );
      });
      assert.deepEqual(history, [{ ids: ["b", "a", "c"], from: 0, to: 1 }]);
      tree.rerender(renderList());
      assert.ok(
        tree
          .getByTestId("drag-live")
          .textContent.includes('Moved "Priority Alpha" to position 2 of 3'),
      );

      // A press that starts on a move button must not start a drag of the row.
      const moveDownB = tree.getByTestId("drag-move-down-b");
      const itemB = tree.getByTestId("drag-item-b");
      act(() => {
        moveDownB.dispatchEvent(
          new MouseEvent("pointerdown", { clientX: 180, clientY: 20, bubbles: true }),
        );
      });
      act(() => {
        itemB.dispatchEvent(
          new MouseEvent("pointermove", { clientX: 180, clientY: 130, bubbles: true }),
        );
      });
      act(() => {
        itemB.dispatchEvent(
          new MouseEvent("pointerup", { clientX: 180, clientY: 130, bubbles: true }),
        );
      });
      assert.equal(history.length, 1);

      // Moving an item to the end disables its "down" button: focus falls back to the row.
      const moveDownA = tree.getByTestId("drag-move-down-a");
      act(() => {
        moveDownA.focus();
        moveDownA.click();
      });
      assert.deepEqual(history[1], { ids: ["b", "c", "a"], from: 1, to: 2 });
      tree.rerender(renderList());
      assert.equal(tree.container.ownerDocument.activeElement, tree.getByTestId("drag-item-a"));
    } finally {
      tree.unmount();
    }
  });

  await it("renders grip icons and horizontal orientation in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(SortableList, {
          items: INITIAL_ITEMS,
          onReorder: () => {},
          orientation: "horizontal",
        }),
      ),
    );
    assert.ok(html.includes("<ol"));
    assert.ok(html.includes("Priority Alpha"));
    assert.ok(html.includes("<svg"));
  });

  await it("manages reordering and announcements via SortableListModel and SortableListController", () => {
    const model = new SortableListModel({ items: INITIAL_ITEMS });
    const controller = new SortableListController(model);
    let reordered: readonly SortableItem[] = INITIAL_ITEMS;

    const first = INITIAL_ITEMS[0];
    assert.ok(first !== undefined);
    assert.equal(controller.getCollectionController().getState().items.length, 3);
    const moved = controller.moveItem(0, 1, first, "item", (next) => {
      reordered = next;
    });
    assert.equal(moved, true);
    assert.deepEqual(
      reordered.map((item) => item.id),
      ["b", "a", "c"],
    );
    assert.ok(controller.getState().announcement.includes("position 2 of 3"));
  });
});
