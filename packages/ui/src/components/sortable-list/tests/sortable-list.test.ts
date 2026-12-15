import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { SortableList } from "../../../../dist/components/sortable-list/index.js";

import type { SortableItem } from "../../../../dist/components/sortable-list/index.js";

const INITIAL_ITEMS: readonly SortableItem[] = [
  { id: "a", label: "Priority Alpha", description: "First item" },
  { id: "b", label: "Priority Beta" },
  { id: "c", label: "Priority Gamma" },
];

await describe("SortableList", async () => {
  await it("reorders via move-up/move-down buttons and keyboard arrows with live region announcement", () => {
    const history: Array<readonly string[]> = [];
    const tree = renderWeb(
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

  await it("renders grip icons and horizontal orientation in SSR", () => {
    const html = renderSsr(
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
});
