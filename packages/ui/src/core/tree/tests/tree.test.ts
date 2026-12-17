import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { TreeController } from "../../../../dist/core/tree/index.js";

await describe("@voloux/ui/core/tree", async () => {
  await it("expands branches and navigates visible nodes with arrow keys", () => {
    const tree = new TreeController({
      nodes: [{ id: "root", children: [{ id: "child-1" }, { id: "child-2" }] }],
    });
    assert.equal(tree.getVisibleNodes().length, 1);
    tree.moveFocus("ArrowRight");
    assert.equal(tree.getVisibleNodes().length, 3);
    assert.equal(tree.moveFocus("ArrowDown"), "child-1");
  });

  await it("moves active focus onto the collapsed ancestor without disturbing unrelated branches", () => {
    const deepTree = new TreeController({
      nodes: [
        { id: "root", children: [{ id: "branch", children: [{ id: "leaf" }] }] },
        { id: "second" },
      ],
      initialExpandedIds: ["root", "branch"],
    });
    assert.equal(deepTree.moveFocus("ArrowDown"), "branch");
    assert.equal(deepTree.moveFocus("ArrowDown"), "leaf");

    deepTree.collapse("root");
    assert.equal(deepTree.getActiveId(), "root");
    assert.ok(deepTree.getVisibleNodes().some((node) => node.id === deepTree.getActiveId()));

    deepTree.collapse("second");
    assert.equal(deepTree.getActiveId(), "root");
  });
});
