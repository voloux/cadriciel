import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { AvatarGroup } from "../../../../dist/components/avatar-group/index.js";

const MEMBERS = [
  { id: "m1", name: "Ada Lovelace", roleLabel: "Lead" },
  { id: "m2", name: "Grace Hopper", roleLabel: "Architect" },
  { id: "m3", name: "Alan Turing", roleLabel: "Research" },
  { id: "m4", name: "Katherine Johnson", roleLabel: "Systems" },
  { id: "m5", name: "Margaret Hamilton", roleLabel: "Flight" },
];

await describe("AvatarGroup", async () => {
  await it("limits visible avatars and toggles overflow member popover", () => {
    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(AvatarGroup, { items: MEMBERS, max: 3, size: "md", testId: "team-group" }),
      ),
    );

    try {
      const overflowBtn = view.getByTestId("team-group-overflow");
      assert.equal(overflowBtn.textContent, "+2");
      assert.equal(overflowBtn.getAttribute("aria-expanded"), "false");

      act(() => {
        overflowBtn.click();
      });

      assert.equal(overflowBtn.getAttribute("aria-expanded"), "true");
      const popover = view.getByTestId("team-group-popover");
      assert.ok(popover.textContent.includes("Margaret Hamilton"));
      assert.ok(popover.textContent.includes("Katherine Johnson"));

      act(() => {
        overflowBtn.click();
      });
      assert.equal(overflowBtn.getAttribute("aria-expanded"), "false");
    } finally {
      view.unmount();
    }
  });

  await it("renders in SSR with overflow count", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(AvatarGroup, { items: MEMBERS, max: 2 }),
      ),
    );
    assert.ok(html.includes("+3"));
  });
});
