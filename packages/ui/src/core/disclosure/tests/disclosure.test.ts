import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  DisclosureController,
  createOpenChangeDetails,
} from "../../../../dist/core/disclosure/index.js";

await describe("@voloux/ui/core/disclosure", async () => {
  await it("handles stack mode depth and nested modal recession scale", () => {
    const stack = new DisclosureController({ mode: "stack" });
    stack.open("m1");
    stack.open("m2");
    stack.open("m3");

    assert.equal(stack.getDepth("m3"), 0);
    assert.equal(stack.getDepth("m2"), 1);
    assert.equal(stack.getDepth("m1"), 2);
    assert.equal(stack.getRecessionScale("m3"), 1);
    assert.ok(Math.abs(stack.getRecessionScale("m2") - 0.96) < 0.0001);
    assert.ok(Math.abs(stack.getRecessionScale("m1") - 0.96 ** 2) < 0.0001);
  });

  await it("enforces single-item exclusion and tracks cancelable open-change details", () => {
    const accordion = new DisclosureController({ mode: "single", initialOpenIds: ["a"] });
    assert.equal(accordion.isOpen("a"), true);

    accordion.open("b");
    assert.equal(accordion.isOpen("a"), false);
    assert.equal(accordion.isOpen("b"), true);

    accordion.toggle("b");
    assert.equal(accordion.isOpen("b"), false);

    const details = createOpenChangeDetails("escape-key", { key: "Escape" });
    assert.equal(details.reason, "escape-key");
    assert.equal(details.isCanceled, false);
    details.cancel();
    assert.equal(details.isCanceled, true);
  });
});
