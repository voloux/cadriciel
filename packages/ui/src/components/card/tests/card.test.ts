import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { DragOwnershipController } from "@voloux/ui/primitives";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Card,
  CardController,
  CardModel,
  isNestedInteractiveEvent,
} from "../../../../dist/components/card/index.js";
import { Stack } from "../../../../dist/components/stack/index.js";

import type { TestContext } from "node:test";

import type { ReactElement } from "react";

interface PressedPage {
  readonly find: (testId: string) => HTMLElement;
  /** The test id of the element that has the focus. */
  readonly focused: () => string | null | undefined;
  readonly log: string[];
}

/** Renders a pressable card around `content`, and hands over what was pressed so far. */
function withPressableCard(
  content: (record: (name: string) => () => void) => ReactElement,
  check: (page: PressedPage) => void,
): void {
  const log: string[] = [];
  const record = (name: string) => (): void => {
    log.push(name);
  };
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      null,
      createElement(
        Card,
        { ariaLabel: "Open", testId: "card", onPress: record("card") },
        content(record),
      ),
    ),
  );
  try {
    check({
      find: tree.getByTestId,
      focused: () => document.activeElement?.getAttribute("data-testid"),
      log,
    });
  } finally {
    tree.unmount();
  }
}

/** Sends an event of the mouse as browsers do. Clicks of a screen reader have a `detail` of 0. */
function sendMouse(target: HTMLElement, type: string, clientX: number, detail = 1): void {
  const init = { bubbles: true, button: 0, cancelable: true, clientX, clientY: 10, detail };
  act(() => {
    target.dispatchEvent(
      type === "click"
        ? new MouseEvent(type, init)
        : new PointerEvent(type, { ...init, pointerId: 1, pointerType: "mouse" }),
    );
  });
}

/** Mocked time passes in small steps, so that what each timer starts can run as well. */
const passTime = (context: TestContext, ms: number): void => {
  for (let passed = 0; passed < ms; passed += 20) {
    act(() => {
      context.mock.timers.tick(20);
    });
  }
};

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

  await it("has the focus after a click on its content, and leaves it to the controls there", () => {
    withPressableCard(
      (record) =>
        createElement(
          "div",
          null,
          createElement("p", { "data-testid": "text" }, "Some words"),
          createElement("button", { "data-testid": "inner", onClick: record("inner") }, "Archive"),
          createElement(
            Card,
            { ariaLabel: "Nested", testId: "nested", onPress: record("nested") },
            createElement("p", { "data-testid": "nested-text" }, "More words"),
          ),
        ),
      ({ find, focused, log }) => {
        sendMouse(find("text"), "pointerdown", 10);
        sendMouse(find("text"), "click", 10);
        assert.deepEqual(log, ["card"]);
        assert.equal(focused(), "card-interactive");

        find("inner").focus();
        sendMouse(find("inner"), "pointerdown", 10);
        sendMouse(find("inner"), "click", 10);
        assert.deepEqual(log, ["card", "inner"]);
        assert.equal(focused(), "inner");

        sendMouse(find("nested-text"), "pointerdown", 10);
        sendMouse(find("nested-text"), "click", 10);
        assert.deepEqual(log, ["card", "inner", "nested"], "only the inner card is pressed");
        assert.equal(focused(), "nested-interactive");
      },
    );
  });

  await it("is not pressed by selecting text, nor by a press that began on a control", () => {
    withPressableCard(
      (record) =>
        createElement(
          "div",
          null,
          createElement("p", { "data-testid": "text" }, "Some words"),
          createElement("button", { "data-testid": "inner", onClick: record("inner") }, "Archive"),
        ),
      ({ find, log }) => {
        const text = find("text");
        sendMouse(text, "pointerdown", 10);
        text.ownerDocument.getSelection()?.selectAllChildren(text);
        sendMouse(text, "click", 80);
        assert.equal(log.length, 0, "the mouse has selected the text");
        sendMouse(text, "pointerdown", 80);
        sendMouse(text, "click", 81);
        assert.deepEqual(log, ["card"], "a click counts, whatever is selected");
        text.ownerDocument.getSelection()?.removeAllRanges();

        // The mouse is released beside the button, so browsers click what is around both places.
        sendMouse(find("inner"), "pointerdown", 10);
        sendMouse(find("card-body"), "click", 80);
        assert.deepEqual(log, ["card"]);
        sendMouse(find("inner"), "pointerdown", 10);
        sendMouse(text, "click", 0, 0);
        assert.deepEqual(log, ["card", "card"], "a screen reader has no press before its click");
      },
    );
  });

  await it("ignores the click at the end of a long press, and no other one", (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const log: string[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          Card,
          {
            ariaLabel: "Open",
            testId: "card",
            onLongPress: () => {
              log.push("held");
            },
            onPress: () => {
              log.push("pressed");
            },
          },
          createElement("p", { "data-testid": "text" }, "Some words"),
        ),
      ),
    );
    try {
      const text = tree.getByTestId("text");
      assert.ok(text.closest("[data-vx-holds-touch]") !== null, "phones select no text there");
      sendMouse(text, "pointerdown", 10);
      passTime(context, 600);
      sendMouse(text, "pointerup", 10);
      sendMouse(text, "click", 10);
      assert.deepEqual(log.splice(0), ["held"]);

      // Released beside the card, so that no click follows.
      sendMouse(text, "pointerdown", 10);
      passTime(context, 600);
      sendMouse(document.body, "pointerup", 400);
      passTime(context, 20);
      DomTestController.dispatchKey(tree.getByTestId("card-interactive"), "Enter");
      assert.deepEqual(log, ["held", "pressed"]);
    } finally {
      tree.unmount();
    }
  });

  await it("leaves a press to something inside that takes the pointer", () => {
    const captured = new Set<number>();
    withPressableCard(
      () =>
        createElement("div", {
          "data-testid": "item",
          onPointerDown: (event: { currentTarget: unknown; pointerId: number }) => {
            DragOwnershipController.recordCapture(event.currentTarget, event.pointerId);
          },
        }),
      ({ find, log }) => {
        const item = find("item");
        Object.assign(item, { hasPointerCapture: (id: number) => captured.has(id) });
        captured.add(1);
        sendMouse(item, "pointerdown", 10);
        assert.notEqual(find("card").getAttribute("data-vx-state"), "press");
        captured.clear();
        sendMouse(item, "click", 10);
        assert.equal(log.length, 0);

        sendMouse(item, "pointerdown", 10);
        sendMouse(item, "click", 10);
        assert.deepEqual(log, ["card"], "nothing has taken this one");
      },
    );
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
