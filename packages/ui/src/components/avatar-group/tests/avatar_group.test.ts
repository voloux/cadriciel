import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  AvatarGroup,
  AvatarGroupController,
  AvatarGroupModel,
  AvatarGroupStyleResolver,
} from "../../../../dist/components/avatar-group/index.js";

const MEMBERS = [
  { id: "m1", name: "Ada Lovelace", roleLabel: "Lead" },
  { id: "m2", name: "Grace Hopper", roleLabel: "Architect" },
  { id: "m3", name: "Alan Turing", roleLabel: "Research" },
  { id: "m4", name: "Katherine Johnson", roleLabel: "Systems" },
  { id: "m5", name: "Margaret Hamilton", roleLabel: "Flight" },
];

await describe("AvatarGroup", async () => {
  await it("limits visible avatars and toggles overflow member popover", () => {
    const view = DomTestController.renderWeb(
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

  await it("fans neighbours away from the hovered avatar in RTL and does not repeat names in the member list", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", layout: { direction: "rtl" } } },
        createElement(AvatarGroup, {
          items: [{ id: "p1", name: "Ada Lovelace", presence: "online" }, ...MEMBERS.slice(1)],
          max: 3,
          size: "md",
          testId: "rtl-group",
        }),
      ),
    );

    try {
      const second = view.getByTestId("rtl-group-item-m2");
      act(() => {
        second.dispatchEvent(new Event("pointerover", { bubbles: true }));
      });
      assert.equal(view.getByTestId("rtl-group-item-p1").style.transform, "translateX(6px)");
      assert.equal(view.getByTestId("rtl-group-item-m3").style.transform, "translateX(-9px)");

      act(() => {
        view.getByTestId("rtl-group-overflow").click();
      });
      const withPresence = view.getByTestId("rtl-group-member-p1").querySelector('[role="img"]');
      assert.equal(withPresence?.getAttribute("aria-label"), "Status: online");
      assert.equal(view.getByTestId("rtl-group-member-m2").querySelector('[role="img"]'), null);
    } finally {
      view.unmount();
    }
  });

  await it("renders in SSR with overflow count", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(AvatarGroup, { items: MEMBERS, max: 2 }),
      ),
    );
    assert.ok(html.includes("+3"));
  });

  await it("manages popover and hover state via AvatarGroupModel and AvatarGroupController", () => {
    const model = new AvatarGroupModel({
      itemCount: 5,
      max: 3,
      size: "md",
      shape: "circle",
      reducedMotion: false,
      rtl: false,
    });
    const controller = new AvatarGroupController(model);
    assert.equal(controller.getState().overflowCount, 2);
    assert.equal(controller.getState().popoverOpen, false);
    controller.togglePopover();
    assert.equal(controller.getState().popoverOpen, true);
    controller.setHoveredIndex(1);
    assert.equal(controller.getState().hoveredIndex, 1);
    controller.clearHoveredIndexIf(1);
    assert.equal(controller.getState().hoveredIndex, null);
    assert.equal(typeof AvatarGroupStyleResolver.resolve, "function");
  });
});
