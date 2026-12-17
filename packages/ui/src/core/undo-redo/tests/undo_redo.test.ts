import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { UndoRedoController } from "../../../../dist/core/undo-redo/index.js";

await describe("@voloux/ui/core/undo-redo", async () => {
  await it("pushes, undoes, and redoes immutable snapshots", () => {
    const history = new UndoRedoController({ initial: "v1" });
    history.push("v2");
    history.push("v3");
    assert.equal(history.undo(), "v2");
    assert.equal(history.redo(), "v3");
  });

  await it("preserves undefined as a valid snapshot when T includes undefined", () => {
    const optional = new UndoRedoController<string | undefined>({ initial: undefined });
    optional.push("draft");
    assert.equal(optional.undo(), undefined);
    assert.equal(optional.canUndo(), false);
    assert.equal(optional.canRedo(), true);
    assert.equal(optional.redo(), "draft");

    optional.push(undefined);
    assert.equal(optional.undo(), "draft");
    assert.equal(optional.redo(), undefined);
    assert.equal(optional.canRedo(), false);
  });
});
