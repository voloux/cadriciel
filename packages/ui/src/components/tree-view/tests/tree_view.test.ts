import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  TreeView,
  TreeViewController,
  TreeViewModel,
} from "../../../../dist/components/tree-view/index.js";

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

    const tree = DomTestController.renderWeb(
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

  await it("navigates from the focused row and keeps one tab stop after expanding a later branch", () => {
    const nodes = [
      { id: "a", label: "Alpha", children: [{ id: "a1", label: "Alpha one" }] },
      { id: "b", label: "Beta", children: [{ id: "b1", label: "Beta one" }] },
      { id: "c", label: "Gamma", disabled: true },
    ];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TreeView, { nodes, testId: "nav-tree" }),
      ),
    );

    try {
      const doc = tree.container.ownerDocument;
      const beta = tree.getByTestId("nav-tree-item-b");
      assert.equal(tree.getByTestId("nav-tree-item-a").getAttribute("tabindex"), "0");

      // Focus arrives on "Beta" directly (click / Tab), not through arrow keys.
      act(() => {
        beta.focus();
      });
      assert.equal(beta.getAttribute("tabindex"), "0");
      assert.equal(tree.getByTestId("nav-tree-item-a").getAttribute("tabindex"), "-1");

      act(() => {
        beta.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      assert.equal(beta.getAttribute("aria-expanded"), "true");
      assert.equal(beta.getAttribute("tabindex"), "0");

      // ArrowDown from the expanded branch enters it instead of restarting at the first root.
      act(() => {
        beta.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      });
      const betaOne = tree.getByTestId("nav-tree-item-b1");
      assert.equal(doc.activeElement, betaOne);
      assert.equal(betaOne.getAttribute("tabindex"), "0");

      // Collapsing the parent over the active child moves the tab stop to the parent.
      act(() => {
        tree.getByTestId("nav-tree-toggle-b").click();
      });
      assert.equal(beta.getAttribute("aria-expanded"), "false");
      assert.equal(beta.getAttribute("tabindex"), "0");
    } finally {
      tree.unmount();
    }
  });

  await it("moves nodes by drag and by Alt+Arrow with announcements and no stray selection", () => {
    const moves: Array<{ nodeId: string; targetId: string; position: string }> = [];
    const selections: Array<readonly string[]> = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TreeView, {
          nodes: TREE_NODES,
          draggable: true,
          testId: "dnd-tree",
          onMoveNode: (move) => {
            moves.push(move);
          },
          onSelect: (ids) => {
            selections.push(ids);
          },
        }),
      ),
    );

    try {
      const src = tree.getByTestId("dnd-tree-item-src");
      const readme = tree.getByTestId("dnd-tree-item-readme");
      Reflect.set(src, "getBoundingClientRect", () => ({
        top: 0,
        bottom: 32,
        left: 0,
        right: 200,
      }));
      Reflect.set(readme, "getBoundingClientRect", () => ({
        top: 40,
        bottom: 72,
        left: 0,
        right: 200,
      }));

      act(() => {
        readme.dispatchEvent(
          new MouseEvent("pointerdown", { clientX: 20, clientY: 56, buttons: 1, bubbles: true }),
        );
      });
      act(() => {
        readme.dispatchEvent(
          new MouseEvent("pointermove", { clientX: 20, clientY: 16, buttons: 1, bubbles: true }),
        );
      });
      act(() => {
        readme.dispatchEvent(
          new MouseEvent("pointerup", { clientX: 20, clientY: 16, bubbles: true }),
        );
        // Browsers dispatch a click on the captured row right after the drag ends.
        readme.click();
      });
      assert.deepEqual(moves, [{ nodeId: "readme", targetId: "src", position: "inside" }]);
      assert.deepEqual(selections, []);
      assert.ok(
        tree.getByTestId("dnd-tree-live").textContent.includes('Moved "README.md" into "src"'),
      );

      // A pointer that comes back with no button held is not a drag in progress.
      act(() => {
        readme.dispatchEvent(
          new MouseEvent("pointerdown", { clientX: 20, clientY: 56, buttons: 1, bubbles: true }),
        );
      });
      act(() => {
        readme.dispatchEvent(
          new MouseEvent("pointermove", { clientX: 20, clientY: 16, buttons: 0, bubbles: true }),
        );
      });
      assert.equal(readme.style.opacity, "1");

      act(() => {
        src.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowDown", altKey: true, bubbles: true }),
        );
      });
      assert.deepEqual(moves[1], { nodeId: "src", targetId: "readme", position: "after" });
      assert.ok(
        tree.getByTestId("dnd-tree-live").textContent.includes('Moved "src" after "README.md"'),
      );
    } finally {
      tree.unmount();
    }
  });

  await it("asks the app to open a closed branch that a node is moved into", (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    for (const isControlled of [true, false]) {
      const asked: string[][] = [];
      const tree = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          null,
          createElement(TreeView, {
            ...(isControlled ? { expandedIds: [] } : {}),
            draggable: true,
            nodes: TREE_NODES,
            testId: "tree",
            onExpandedChange: (ids: readonly string[]) => {
              asked.push([...ids]);
            },
            onMoveNode: () => {},
          }),
        ),
      );
      const src = tree.getByTestId("tree-item-src");
      const readme = tree.getByTestId("tree-item-readme");
      const send = (type: string, clientY: number): void => {
        act(() => {
          readme.dispatchEvent(
            new MouseEvent(type, { bubbles: true, buttons: 1, clientX: 20, clientY }),
          );
        });
      };
      try {
        const sides = { left: 0, right: 200 };
        Reflect.set(src, "getBoundingClientRect", () => ({ ...sides, bottom: 32, top: 0 }));
        Reflect.set(readme, "getBoundingClientRect", () => ({ ...sides, bottom: 72, top: 40 }));
        // Held over the closed branch for a while.
        send("pointerdown", 56);
        send("pointermove", 16);
        act(() => {
          context.mock.timers.tick(500);
        });
        assert.deepEqual(asked, [["src"]]);
        assert.equal(src.getAttribute("aria-expanded"), isControlled ? "false" : "true");
        send("pointercancel", 16);

        act(() => {
          readme.dispatchEvent(
            new KeyboardEvent("keydown", { altKey: true, bubbles: true, key: "ArrowRight" }),
          );
        });
        assert.equal(asked.length, isControlled ? 2 : 1, "only while it is still closed");
        assert.equal(src.getAttribute("aria-expanded"), isControlled ? "false" : "true");
      } finally {
        tree.unmount();
      }
    }
  });

  await it("renders expanded hierarchy in SSR", () => {
    const html = DomTestController.renderSsr(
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

  await it("manages tree expansion, selection, and keyboard navigation via TreeViewModel and TreeViewController", () => {
    const model = new TreeViewModel({ nodes: TREE_NODES, multiple: true });
    const controller = new TreeViewController(model);

    assert.deepEqual(
      controller
        .getTreeController()
        .getVisibleNodes()
        .map((n) => n.id),
      ["src", "readme"],
    );

    controller.toggleNode("src");
    assert.deepEqual(controller.getState().expandedIds, ["src"]);
    assert.equal(controller.getState().visibleNodes.length, 4);

    controller.selectNode("index-ts", false);
    controller.selectNode("utils-ts", true);
    assert.deepEqual(controller.getState().selectedIds, ["index-ts", "utils-ts"]);
  });

  await it("supports '*' sibling expansion and lazy onLoadChildren on ArrowRight", async () => {
    let loadedFor = "";
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TreeView, {
          testId: "ent-tree",
          nodes: [
            { id: "p1", label: "Parent 1", children: [{ id: "c1", label: "Child 1" }] },
            { id: "p2", label: "Parent 2", children: [{ id: "c2", label: "Child 2" }] },
            { id: "lazy", label: "Lazy Branch", hasChildren: true },
          ],
          onLoadChildren: async (node) => {
            await Promise.resolve();
            loadedFor = node.id;
            return [{ id: `${node.id}-child`, label: "Loaded Child" }];
          },
        }),
      ),
    );

    try {
      const p1 = tree.getByTestId("ent-tree-item-p1");
      act(() => {
        p1.focus();
      });
      DomTestController.dispatchKey(p1, "*");
      assert.equal(tree.getByTestId("ent-tree-item-p1").getAttribute("aria-expanded"), "true");
      assert.equal(tree.getByTestId("ent-tree-item-p2").getAttribute("aria-expanded"), "true");

      const lazyItem = tree.getByTestId("ent-tree-item-lazy");
      act(() => {
        lazyItem.focus();
      });
      DomTestController.dispatchKey(lazyItem, "ArrowRight");
      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 25);
        });
      });
      assert.equal(loadedFor, "lazy");
    } finally {
      tree.unmount();
    }
  });
});
