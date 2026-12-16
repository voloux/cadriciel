import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { TopAppBar } from "../../../../dist/components/top-app-bar/index.js";

await describe("TopAppBar", async () => {
  await it("renders header landmark, title, subtitle, actions, and invokes onBack", () => {
    let backCount = 0;

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "liquid-glass" } },
        createElement(TopAppBar, {
          title: "Settings",
          subtitle: "Workspace preferences",
          largeTitle: true,
          scrolled: false,
          safeArea: true,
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
    const html = renderSsr(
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
});
