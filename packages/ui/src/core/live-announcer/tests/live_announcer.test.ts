import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  LiveAnnouncerController,
  LiveAnnouncerModel,
} from "../../../../dist/core/live-announcer/index.js";

await describe("@voloux/ui/core/live-announcer", async () => {
  await it("deduplicates rapid identical announcements and toggles NBSP on repeated announcements after window", () => {
    const controller = new LiveAnnouncerController(new LiveAnnouncerModel());

    assert.equal(controller.announce("   ", "polite", 100), false);
    assert.equal(controller.announce("Saved", "polite", 100), true);
    assert.equal(controller.getState().politeMessage, "Saved");
    assert.equal(controller.getState().sequence, 1);

    // Duplicate within DEDUP_WINDOW_MS (150ms) is ignored
    assert.equal(controller.announce("Saved", "polite", 200), false);
    assert.equal(controller.getState().sequence, 1);

    // Repeat after window appends NBSP so screen readers re-read it
    assert.equal(controller.announce("Saved", "polite", 300), true);
    assert.equal(controller.getState().politeMessage, "Saved\u00A0");
    assert.equal(controller.getState().sequence, 2);

    // Assertive channel tracks independently from polite channel
    assert.equal(controller.announce("Connection lost", "assertive", 350), true);
    assert.equal(controller.getState().assertiveMessage, "Connection lost");
    assert.equal(controller.getState().politeMessage, "Saved\u00A0");

    controller.clear();
    assert.equal(controller.getState().politeMessage, "");
    assert.equal(controller.getState().assertiveMessage, "");
  });
});
