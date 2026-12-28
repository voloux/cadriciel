import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Timeline,
  TimelineController,
  TimelineModel,
} from "../../../../dist/components/timeline/index.js";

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

function wrapOf(orientation: "horizontal" | "vertical"): string {
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: { preset: "elevated" } },
      createElement(Timeline, { items: EVENTS, orientation, testId: "feed" }),
    ),
  );
  const { flexWrap } = tree.getByTestId("feed").style;
  tree.unmount();
  return flexWrap;
}

await describe("Timeline", async () => {
  await it("renders semantic ol/li elements and expands item details on toggle", () => {
    const tree = DomTestController.renderWeb(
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
      const details = tree.getByTestId("feed-details-e2");
      assert.ok(details.textContent.includes("Canary weight: 25%"));
      // The toggle points at the panel it controls, with an id unique to this timeline.
      assert.equal(toggle.getAttribute("aria-controls"), details.getAttribute("id"));
      assert.ok(!(details.getAttribute("id") ?? "").startsWith("voloux-timeline-"));

      // A finished step is announced as such, not only painted with a check mark.
      const completedNode = tree
        .getByTestId("feed-item-e1")
        .querySelector('[role="img"][aria-label="Completed"]');
      assert.ok(completedNode !== null);
    } finally {
      tree.unmount();
    }
  });

  await it("supports horizontal orientation and SSR rendering", () => {
    const html = DomTestController.renderSsr(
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

  await it("goes on in the next row without room for its steps, but only from side to side", () => {
    assert.equal(wrapOf("horizontal"), "wrap");
    assert.equal(wrapOf("vertical"), "");
  });

  await it("manages expanded item state via TimelineModel and TimelineController", () => {
    const model = new TimelineModel({ initialExpandedIds: ["e2"] });
    const controller = new TimelineController(model);

    assert.equal(controller.isExpanded("e2"), true);
    assert.equal(controller.getDisclosureController().isOpen("e2"), true);

    controller.toggleItem("e2");
    assert.equal(controller.isExpanded("e2"), false);
    assert.deepEqual(controller.getState().expandedIds, []);

    controller.toggleItem("e1");
    controller.toggleItem("e3");
    assert.deepEqual(controller.getState().expandedIds, ["e1", "e3"]);
  });
});
