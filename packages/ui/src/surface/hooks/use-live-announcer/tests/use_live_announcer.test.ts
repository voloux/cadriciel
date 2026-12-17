import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { useLiveAnnouncer } from "../../../../../dist/surface/hooks/use-live-announcer/index.js";

import type { ReactElement } from "react";

await describe("useLiveAnnouncer", async () => {
  await it("announces polite and assertive messages into the provider live region and clears them", () => {
    const captured: { value: ReturnType<typeof useLiveAnnouncer> | null } = { value: null };

    function useAnnouncerHarness(): ReactElement {
      captured.value = useLiveAnnouncer();
      return createElement("span", null, "harness");
    }

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" }, scheme: "light" },
        createElement(useAnnouncerHarness),
      ),
    );

    try {
      assert.ok(captured.value !== null);
      const polite = tree.query('[data-vx-live-channel="polite"]');
      const assertive = tree.query('[data-vx-live-channel="assertive"]');
      assert.ok(polite !== null);
      assert.ok(assertive !== null);

      act(() => {
        captured.value?.announce("Item archived");
      });
      assert.equal(polite.textContent, "Item archived");

      act(() => {
        captured.value?.announce("Network error", "assertive");
      });
      assert.equal(assertive.textContent, "Network error");

      act(() => {
        captured.value?.clear();
      });
      assert.equal(polite.textContent, "");
      assert.equal(assertive.textContent, "");
    } finally {
      tree.unmount();
      captured.value?.clear();
    }
  });
});
