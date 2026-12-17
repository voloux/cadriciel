import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { LiveAnnouncerController } from "@voloux/ui/core";

import { LiveAnnouncerRegion } from "../../../../../dist/surface/components/live-announcer-region/index.web.js";

await describe("LiveAnnouncerRegion", async () => {
  await it("renders polite and assertive live regions and reacts to controller announcements", () => {
    const controller = new LiveAnnouncerController();
    const tree = DomTestController.renderWeb(createElement(LiveAnnouncerRegion, { controller }));

    try {
      const root = tree.query('[data-vx-live-announcer="true"]');
      assert.ok(root !== null);

      const polite = tree.query('[data-vx-live-channel="polite"]');
      const assertive = tree.query('[data-vx-live-channel="assertive"]');
      assert.ok(polite !== null);
      assert.ok(assertive !== null);
      assert.equal(polite.getAttribute("aria-live"), "polite");
      assert.equal(polite.getAttribute("aria-atomic"), "true");
      assert.equal(assertive.getAttribute("aria-live"), "assertive");
      assert.equal(assertive.getAttribute("aria-atomic"), "true");
      assert.equal(assertive.getAttribute("role"), null);

      act(() => {
        controller.announce("Saved draft", "polite");
      });
      assert.equal(polite.textContent, "Saved draft");
      assert.equal(assertive.getAttribute("role"), null);

      act(() => {
        controller.announce("Connection lost", "assertive");
      });
      assert.equal(assertive.textContent, "Connection lost");
      assert.equal(assertive.getAttribute("role"), "alert");

      act(() => {
        controller.clear();
      });
      assert.equal(polite.textContent, "");
      assert.equal(assertive.textContent, "");
      assert.equal(assertive.getAttribute("role"), null);
    } finally {
      tree.unmount();
    }
  });
});
