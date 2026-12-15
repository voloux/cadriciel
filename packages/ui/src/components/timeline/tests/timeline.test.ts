import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Timeline } from "../../../../dist/components/timeline/index.js";

const EVENTS = [
  {
    id: "e1",
    title: "Build queued",
    description: "Runner picked up job #42.",
    timestamp: "09:00",
    status: "completed" as const,
  },
  {
    id: "e2",
    title: "Deploying",
    description: "Rolling out to us-east1.",
    timestamp: "09:04",
    status: "active" as const,
    details: "Canary weight: 25%",
  },
  { id: "e3", title: "Verification", timestamp: "09:10", status: "upcoming" as const },
];

await describe("Timeline", async () => {
  await it("renders semantic ol/li elements and expands item details on toggle", () => {
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(Timeline, { items: EVENTS, testId: "feed" }),
      ),
    );

    try {
      const root = tree.getByTestId("feed");
      assert.equal(root.tagName.toLowerCase(), "ol");
      const activeItem = tree.getByTestId("feed-item-e2");
      assert.equal(activeItem.tagName.toLowerCase(), "li");
      assert.equal(activeItem.getAttribute("aria-current"), "step");

      assert.equal(tree.container.querySelector('[data-testid="feed-details-e2"]'), null);
      const toggle = tree.getByTestId("feed-toggle-e2");
      assert.equal(toggle.getAttribute("aria-expanded"), "false");

      act(() => {
        toggle.click();
      });

      assert.equal(toggle.getAttribute("aria-expanded"), "true");
      assert.ok(tree.getByTestId("feed-details-e2").textContent.includes("Canary weight: 25%"));
    } finally {
      tree.unmount();
    }
  });

  await it("supports horizontal orientation and SSR rendering", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Timeline, {
          items: EVENTS,
          orientation: "horizontal",
          ariaLabel: "Deployment timeline",
        }),
      ),
    );
    assert.ok(html.includes("<ol"));
    assert.ok(html.includes("Build queued"));
    assert.ok(html.includes("Deploying"));
  });
});
