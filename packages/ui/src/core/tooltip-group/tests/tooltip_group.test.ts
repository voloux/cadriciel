import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { TooltipGroupController } from "../../../../dist/core/tooltip-group/index.js";

await describe("@voloux/ui/core/tooltip-group", async () => {
  await it("applies warmup delay on initial enter and zero-delay handoff within cooldown window", () => {
    const tooltips = new TooltipGroupController();
    const first = tooltips.enter("t1", 0);
    assert.equal(first.openImmediately, false);
    assert.equal(first.delayMs, 400);

    tooltips.commitOpen("t1", 400);
    tooltips.leave("t1", 500);

    const handoff = tooltips.enter("t2", 650);
    assert.equal(handoff.openImmediately, true);
    assert.equal(handoff.delayMs, 0);
  });
});
