import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { TreeView } from "../../../../dist/components/tree-view/index.js";

const TREE_NODES = [
  {
    id: "src",
    label: "src",
    children: [
      { id: "index-ts", label: "index.ts" },
      { id: "utils-ts", label: "utils.ts" },
    ],
  },
  { id: "readme", label: "README.md" },
];

await describe("TreeView", async () => {
  await it("expands and collapses via ArrowRight and ArrowLeft and selects nodes", () => {
    const selectedHistory: Array<readonly string[]> = [];

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TreeView, {
          nodes: TREE_NODES,
          ariaLabel: "Project files",
          testId: "file-tree",
          onSelect: (ids) => {
            selectedHistory.push(ids);
          },
        }),
      ),
    );

    try {
      const root = tree.getByTestId("file-tree");
      assert.equal(root.getAttribute("role"), "tree");

      const srcItem = tree.getByTestId("file-tree-item-src");
      assert.equal(srcItem.getAttribute("role"), "treeitem");
      assert.equal(srcItem.getAttribute("aria-expanded"), "false");

      // ArrowRight expands "src"
      act(() => {
        srcItem.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      assert.equal(srcItem.getAttribute("aria-expanded"), "true");
      const indexItem = tree.getByTestId("file-tree-item-index-ts");
      assert.ok(indexItem.textContent.includes("index.ts"));

      // Click selects "index-ts"
      act(() => {
        indexItem.click();
      });
      assert.equal(indexItem.getAttribute("aria-selected"), "true");
      assert.deepEqual(selectedHistory, [["index-ts"]]);

      // ArrowLeft on expanded "src" collapses it
      act(() => {
        srcItem.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
      });
      assert.equal(srcItem.getAttribute("aria-expanded"), "false");
    } finally {
      tree.unmount();
    }
  });

  await it("renders expanded hierarchy in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TreeView, {
          nodes: TREE_NODES,
          defaultExpandedIds: ["src"],
          testId: "ssr-tree",
        }),
      ),
    );

    assert.ok(html.includes('role="tree"'));
    assert.ok(html.includes('role="treeitem"'));
    assert.ok(html.includes("index.ts"));
  });
});
