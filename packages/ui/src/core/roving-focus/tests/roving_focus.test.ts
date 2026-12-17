import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { RovingFocusController } from "../../../../dist/core/roving-focus/index.js";

await describe("@voloux/ui/core/roving-focus", async () => {
  await it("navigates 2D grids skipping disabled indices", () => {
    const grid = new RovingFocusController({
      count: 9,
      orientation: "grid",
      columns: 3,
      disabledIndices: [1, 4],
    });
    assert.equal(grid.getActiveIndex(), 0);
    assert.equal(grid.move("ArrowRight"), 2);
    assert.equal(grid.move("ArrowDown"), 5);
    assert.equal(grid.move("End"), 8);
    assert.equal(grid.move("Home"), 0);
    assert.equal(grid.move("PageDown"), 5);
  });

  await it("keeps PageUp/PageDown off disabled boundaries and preserves ragged grid columns", () => {
    const list = new RovingFocusController({
      count: 10,
      orientation: "vertical",
      disabledIndices: [0, 9],
      initialIndex: 3,
    });
    assert.equal(list.move("PageUp"), 1);
    list.setActiveIndex(6);
    assert.equal(list.move("PageDown"), 8);

    const ragged = new RovingFocusController({
      count: 8,
      orientation: "grid",
      columns: 3,
      initialIndex: 7,
    });
    assert.equal(ragged.move("ArrowDown"), 1);
    assert.equal(ragged.move("ArrowUp"), 7);
    ragged.setActiveIndex(5);
    assert.equal(ragged.move("ArrowDown"), 2);
    assert.equal(ragged.move("ArrowUp"), 5);
  });
});
