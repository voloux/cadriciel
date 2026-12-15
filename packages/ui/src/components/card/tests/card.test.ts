import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Card } from "../../../../dist/components/card/index.js";

await describe("Card", async () => {
  await it("renders polymorphic slots and stops press propagation from nested controls", () => {
    let cardPressCount = 0;
    let nestedButtonCount = 0;

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Card,
          {
            as: "article",
            interactive: true,
            selected: true,
            tone: "brand",
            emphasis: "soft",
            testId: "project-card",
            media: createElement("div", null, "Cover media"),
            header: createElement("span", null, "Project Alpha"),
            footer: createElement(
              "button",
              {
                type: "button",
                "data-testid": "nested-action",
                onClick: () => {
                  nestedButtonCount += 1;
                },
              },
              "Archive",
            ),
            onPress: () => {
              cardPressCount += 1;
            },
          },
          createElement("p", null, "Card body summary"),
        ),
      ),
    );

    try {
      const root = tree.getByTestId("project-card");
      assert.equal(root.tagName.toLowerCase(), "article");
      assert.ok(tree.getByTestId("project-card-media").textContent.includes("Cover media"));
      assert.ok(tree.getByTestId("project-card-header").textContent.includes("Project Alpha"));
      assert.ok(tree.getByTestId("project-card-body").textContent.includes("Card body summary"));

      const nestedBtn = tree.getByTestId("nested-action");
      act(() => {
        nestedBtn.click();
      });
      assert.equal(nestedButtonCount, 1);
      assert.equal(cardPressCount, 0);

      const interactiveSurface = tree.getByTestId("project-card-interactive");
      act(() => {
        interactiveSurface.click();
      });
      assert.equal(cardPressCount, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("renders cleanly in SSR with concentric radius attributes", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "liquid-glass" } },
        createElement(
          Card,
          { emphasis: "glass", radius: 24, padding: 16, testId: "ssr-card" },
          createElement("span", null, "Glass card"),
        ),
      ),
    );

    assert.ok(html.includes('data-vx-radius="24"'));
    assert.ok(html.includes("Glass card"));
  });
});
