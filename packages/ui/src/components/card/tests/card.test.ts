import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Card,
  CardController,
  CardModel,
  isNestedInteractiveEvent,
} from "../../../../dist/components/card/index.js";
import { Stack } from "../../../../dist/components/stack/index.js";

await describe("Card", async () => {
  await it("renders polymorphic slots and stops press propagation from nested controls", () => {
    let cardPressCount = 0;
    let nestedButtonCount = 0;

    const tree = DomTestController.renderWeb(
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
          createElement("div", { role: "slider", tabIndex: 0, "data-testid": "nested-slider" }),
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

      // A button inside a button is lost to screen readers, so the card's own lies next to them.
      assert.equal(interactiveSurface.tagName, "BUTTON");
      assert.equal(interactiveSurface.childElementCount, 0);
      assert.equal(nestedBtn.parentElement?.closest("button, [role=button]"), null);
      assert.equal(interactiveSurface.getAttribute("aria-pressed"), "true");
      const title = tree.container.querySelector(
        `[id="${interactiveSurface.getAttribute("aria-labelledby") ?? ""}"]`,
      );
      assert.equal(title?.textContent, "Project Alpha");

      // Pressing or focusing the nested control is not a press / focus of the card.
      act(() => {
        nestedBtn.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
      });
      assert.notEqual(root.getAttribute("data-vx-state"), "press");
      act(() => {
        nestedBtn.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));
        nestedBtn.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
        nestedBtn.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
      });
      assert.notEqual(root.getAttribute("data-vx-state"), "focus");
      act(() => {
        interactiveSurface.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
      });
      assert.equal(root.getAttribute("data-vx-state"), "focus");
      act(() => {
        interactiveSurface.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
      });
      assert.equal(root.getAttribute("data-vx-state"), "press");
      act(() => {
        interactiveSurface.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));
      });

      // Sliders and labels inside a card are controls too.
      const slider = tree.getByTestId("nested-slider");
      act(() => {
        slider.click();
      });
      assert.equal(cardPressCount, 0);

      act(() => {
        interactiveSurface.click();
      });
      assert.equal(cardPressCount, 1);

      // The whole card answers to a click, not only the part the button shows.
      act(() => {
        tree.getByTestId("project-card-body").click();
      });
      assert.equal(cardPressCount, 2);
    } finally {
      tree.unmount();
    }
  });

  await it("renders cleanly in SSR with concentric radius attributes", () => {
    const html = DomTestController.renderSsr(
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

  await it("uses config.defaults.card emphasis, tier, and radius while explicit props take precedence", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "elevated",
            geometry: { spacingUnit: 4, radiusBase: 8 },
            defaults: { card: { emphasis: "outline", tier: "recessed", radius: "sm" } },
          },
        },
        createElement(Card, { testId: "default-card" }, createElement("span", null, "Default")),
        createElement(
          Card,
          { emphasis: "glass", tier: "base", radius: 20, testId: "override-card" },
          createElement("span", null, "Override"),
        ),
        createElement(
          VolouxProvider,
          { config: { defaults: { card: { radius: "none" } } } },
          createElement(
            Card,
            { radius: 24, padding: 8, testId: "outer-card" },
            createElement(
              Card,
              { testId: "sharp-nested-card" },
              createElement("span", null, "Sharp"),
            ),
          ),
        ),
      ),
    );

    try {
      const defaultCard = tree.getByTestId("default-card");
      assert.equal(defaultCard.getAttribute("data-vx-emphasis"), "outline");
      assert.equal(defaultCard.getAttribute("data-vx-surface"), "recessed");
      assert.equal(defaultCard.getAttribute("data-vx-radius"), "6");

      const overrideCard = tree.getByTestId("override-card");
      assert.equal(overrideCard.getAttribute("data-vx-emphasis"), "glass");
      assert.equal(overrideCard.getAttribute("data-vx-surface"), "base");
      assert.equal(overrideCard.getAttribute("data-vx-radius"), "20");

      const sharpNestedCard = tree.getByTestId("sharp-nested-card");
      assert.equal(sharpNestedCard.getAttribute("data-vx-radius"), "0");
    } finally {
      tree.unmount();
    }
  });

  await it("manages interaction state and nested event guards via CardModel and CardController", () => {
    const model = new CardModel({ disabled: false, selected: false });
    const controller = new CardController(model);
    let pressCount = 0;

    assert.equal(controller.resolveSurfaceState(true), "rest");
    controller.handleHoverIn();
    assert.equal(controller.resolveSurfaceState(true), "hover");

    assert.equal(
      controller.handleClick({}, true, () => {
        pressCount += 1;
      }),
      true,
    );
    assert.equal(pressCount, 1);

    const nestedTarget = { tagName: "BUTTON", parentElement: null };
    assert.equal(isNestedInteractiveEvent({ target: nestedTarget, currentTarget: {} }), true);

    controller.syncExternal(true, false);
    assert.equal(controller.resolveSurfaceState(true), "disabled");
  });

  await it("applies config.defaults.tokens.cardRadius, cardBg, and opt-in containerQuery", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "elevated",
            layout: { containerQueries: true },
            defaults: { tokens: { cardRadius: "16px", cardBg: "#f8fafc" } },
          },
        },
        createElement(Card, { testId: "token-card", containerQuery: true }, "Body"),
      ),
    );

    try {
      const card = tree.getByTestId("token-card");
      assert.equal(card.getAttribute("data-vx-radius"), "16");
      assert.equal(card.style.containerType, "inline-size");
      assert.ok(card.style.backgroundColor.length > 0);
    } finally {
      tree.unmount();
    }
  });

  await it("lets a lone Stack lay out the whole header or footer row", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Card,
          {
            testId: "card",
            header: createElement("span", null, "Title"),
            footer: createElement(Stack, { direction: "horizontal", justify: "end" }, "Actions"),
          },
          "Body",
        ),
      ),
    );
    try {
      // Loose parts are spread over the row. A column stretches the Stack to its full width.
      assert.equal(tree.getByTestId("card-header").style.flexDirection, "row");
      assert.equal(tree.getByTestId("card-header").style.justifyContent, "space-between");
      assert.equal(tree.getByTestId("card-footer").style.flexDirection, "column");
    } finally {
      tree.unmount();
    }
  });
});
