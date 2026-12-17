import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { SelectionController, SelectionModel } from "../../../../dist/core/selection/index.js";

await describe("@voloux/ui/core/selection", async () => {
  await it("handles tri-state parent cascade and enforces min/max selection bounds", () => {
    const selection = new SelectionController({
      items: ["group", "a", "b"],
      childrenByParent: { group: ["a", "b"] },
      minSelected: 1,
      maxSelected: 2,
      initialSelected: ["a"],
    });
    assert.equal(selection.getCheckState("group"), "indeterminate");
    selection.select("b");
    assert.equal(selection.getCheckState("group"), "checked");
    selection.deselect("group");
    assert.equal(selection.getSelectedIds().length, 1);
  });

  await it("supports none, single, multiple, Shift range, selectAll, and disabledKeys in SelectionModel", () => {
    const items = ["r1", "r2", "r3", "r4", "r5"];
    const noneModel = new SelectionModel({ items, mode: "none" });
    assert.deepEqual(noneModel.toggle("r1"), []);

    const singleModel = new SelectionModel({ items, mode: "single" });
    assert.deepEqual(singleModel.toggle("r1"), ["r1"]);
    assert.deepEqual(singleModel.toggle("r2"), ["r2"]);

    const multiModel = new SelectionModel({ items, mode: "multiple", disabledKeys: ["r3"] });
    multiModel.toggle("r1");
    assert.deepEqual(multiModel.selectRange("r4"), ["r1", "r2", "r4"]);
    assert.deepEqual(multiModel.selectAll(), ["r1", "r2", "r4", "r5"]);
  });
});
