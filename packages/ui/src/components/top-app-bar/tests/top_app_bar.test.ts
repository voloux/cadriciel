import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { InteractionController, InteractionModel } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  TopAppBar,
  TopAppBarController,
  TopAppBarModel,
} from "../../../../dist/components/top-app-bar/index.js";

await describe("TopAppBar", async () => {
  await it("renders header landmark, title, subtitle, actions, and invokes onBack", () => {
    let backCount = 0;

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "liquid-glass" } },
        createElement(TopAppBar, {
          title: "Settings",
          subtitle: "Workspace preferences",
          largeTitle: true,
          scrolled: false,
          safeArea: true,
          desktopDragRegion: "drag",
          ariaLabel: "Settings toolbar",
          testId: "app-bar",
          onBack: () => {
            backCount += 1;
          },
          actions: createElement("span", null, "Save"),
        }),
      ),
    );

    try {
      const header = tree.getByTestId("app-bar");
      assert.equal(header.tagName, "HEADER");
      // The label names the landmark itself, not a role-less inner wrapper.
      assert.equal(header.getAttribute("aria-label"), "Settings toolbar");

      const largeTitle = tree.getByTestId("app-bar-large-title");
      assert.ok(largeTitle.textContent.includes("Settings"));

      const subtitle = tree.getByTestId("app-bar-subtitle");
      assert.ok(subtitle.textContent.includes("Workspace preferences"));

      const actions = tree.getByTestId("app-bar-actions");
      assert.ok(actions.textContent.includes("Save"));

      const backButton = tree.getByTestId("app-bar-back");
      act(() => {
        backButton.click();
      });
      assert.equal(backCount, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("collapses largeTitle into compact bar when scrolled and renders in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "liquid-glass" } },
        createElement(TopAppBar, {
          title: "Inbox",
          largeTitle: true,
          scrolled: true,
          testId: "scrolled-bar",
        }),
      ),
    );

    assert.ok(html.includes("<header"));
    assert.ok(html.includes("Inbox"));
    assert.ok(!html.includes("scrolled-bar-large-title"));
  });

  await it("extends InteractionModel and InteractionController for back-button interaction", () => {
    let pressed = 0;
    const model = new TopAppBarModel();
    const controller = new TopAppBarController(model);

    assert.ok(model instanceof InteractionModel);
    assert.ok(controller instanceof InteractionController);

    controller.handleBackHoverIn();
    assert.equal(controller.getState().hovered, true);
    controller.handleBackHoverOut();
    assert.equal(controller.getState().hovered, false);
    controller.handleBackPress({
      onBack: () => {
        pressed += 1;
      },
    });
    assert.equal(pressed, 1);
  });
});
