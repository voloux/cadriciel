import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { LiveAnnouncerController } from "@voloux/ui/core";

import { LiveAnnouncerRegion } from "../../../../../dist/surface/components/live-announcer-region/index.web.js";

/** Takes the place of React Native, which only runs in an app. */
const REACT_NATIVE = `data:text/javascript,${encodeURIComponent(`
  const { spokenOnNative } = globalThis;
  export const AccessibilityInfo = {
    announceForAccessibility: (message) => spokenOnNative.push(message),
    announceForAccessibilityWithOptions: (message, { queue }) =>
      spokenOnNative.push(queue ? message + " (waits)" : message),
  };
`)}`;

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

  await it("reads out every message once on React Native, also after an urgent one", async () => {
    const spoken: string[] = [];
    Reflect.set(globalThis, "spokenOnNative", spoken);
    const hooks = registerHooks({
      resolve: (specifier, context, nextResolve) =>
        specifier === "react-native"
          ? { shortCircuit: true, url: REACT_NATIVE }
          : nextResolve(specifier, context),
    });
    const native =
      await import("../../../../../dist/surface/components/live-announcer-region/index.native.js");
    hooks.deregister();

    const controller = new LiveAnnouncerController();
    const region = createElement(native.LiveAnnouncerRegion, { controller });
    const say = (messages: ReadonlyArray<readonly [string, "assertive" | "polite"]>): string[] => {
      act(() => {
        for (const [message, politeness] of messages) {
          controller.announce(message, politeness);
        }
      });
      return spoken.splice(0);
    };
    const first = DomTestController.renderWeb(region);
    try {
      assert.deepEqual(say([["Connection lost", "assertive"]]), ["Connection lost"]);
      assert.deepEqual(say([["Reconnected", "polite"]]), ["Reconnected (waits)"]);
      const atOnce = say([
        ["Draft saved", "polite"],
        ["Upload failed", "assertive"],
      ]);
      assert.deepEqual(atOnce, ["Draft saved (waits)", "Upload failed"]);
    } finally {
      first.unmount();
    }
    const second = DomTestController.renderWeb(region);
    try {
      assert.deepEqual(spoken, [], "old messages are not repeated");
      assert.deepEqual(say([["Upload finished", "polite"]]), ["Upload finished (waits)"]);
    } finally {
      second.unmount();
    }
  });
});
