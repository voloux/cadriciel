import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Button } from "../../../../dist/components/button/index.js";
import {
  HoverCard,
  HoverCardController,
  HoverCardModel,
  HoverCardOriginStyleResolver,
} from "../../../../dist/components/hover-card/index.js";

await describe("HoverCard", async () => {
  await it("opens on keyboard focus, stays open across pointer bridge, and closes on Escape", () => {
    const changes: boolean[] = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(HoverCard, {
          trigger: createElement("span", null, "@voloux"),
          content: createElement("div", null, "Universal Design System"),
          openDelayMs: 0,
          closeDelayMs: 250,
          testId: "profile-card",
          onOpenChange: (nextOpen: boolean) => {
            changes.push(nextOpen);
          },
        }),
      ),
    );

    try {
      const trigger = tree.getByTestId("profile-card-trigger");
      assert.equal(document.body.querySelector('[data-testid="profile-card-content"]'), null);

      act(() => {
        trigger.focus();
      });

      const content = document.body.querySelector<HTMLElement>(
        '[data-testid="profile-card-content"]',
      );
      assert.ok(content !== null);
      assert.equal(content.getAttribute("role"), "region");
      assert.ok(content.textContent.includes("Universal Design System"));

      act(() => {
        trigger.dispatchEvent(new MouseEvent("pointerleave", { bubbles: true }));
        content.dispatchEvent(new MouseEvent("pointerenter", { bubbles: true }));
      });
      const stillOpen = document.body.querySelector<HTMLElement>(
        '[data-testid="profile-card-content"]',
      );
      assert.ok(stillOpen !== null);
      assert.ok(stillOpen.textContent.includes("Universal"));

      act(() => {
        trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      });
      assert.equal(document.body.querySelector('[data-testid="profile-card-content"]'), null);
      assert.ok(changes.includes(true));
      assert.ok(changes.includes(false));
    } finally {
      tree.unmount();
    }
  });

  await it("renders trigger in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(HoverCard, {
          trigger: createElement("span", null, "Author"),
          content: createElement("div", null, "Details"),
        }),
      ),
    );
    assert.ok(html.includes("Author"));
  });

  await it("reports only real open-state changes and dismisses on Escape when focus is outside", () => {
    const changes: boolean[] = [];

    const renderCard = (openDelayMs: number, testId: string) =>
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(HoverCard, {
          trigger: createElement("span", null, "@voloux"),
          content: createElement("div", null, "Universal Design System"),
          openDelayMs,
          closeDelayMs: 0,
          testId,
          onOpenChange: (nextOpen: boolean) => {
            changes.push(nextOpen);
          },
        }),
      );

    const pending = DomTestController.renderWeb(renderCard(5000, "pending-card"));
    try {
      const trigger = pending.getByTestId("pending-card-trigger");
      DomTestController.dispatchPointer(trigger, "pointerover");
      DomTestController.dispatchPointer(trigger, "pointerout");
      assert.deepEqual(changes, []);
    } finally {
      pending.unmount();
    }

    const tree = DomTestController.renderWeb(renderCard(0, "esc-card"));
    try {
      const trigger = tree.getByTestId("esc-card-trigger");
      DomTestController.dispatchPointer(trigger, "pointerover");
      assert.ok(document.body.querySelector('[data-testid="esc-card-content"]') !== null);
      assert.deepEqual(changes, [true]);

      DomTestController.dispatchKey(document.body, "Escape");
      assert.equal(document.body.querySelector('[data-testid="esc-card-content"]'), null);
      assert.deepEqual(changes, [true, false]);
    } finally {
      tree.unmount();
    }
  });

  await it("manages disclosure state and origin resolution via HoverCardModel and HoverCardController", () => {
    const changes: boolean[] = [];
    const model = new HoverCardModel(false);
    const controller = new HoverCardController(model);
    controller.syncOptions({
      openDelayMs: 0,
      closeDelayMs: 0,
      disabled: false,
      onOpenChange: (next) => {
        changes.push(next);
      },
    });

    assert.equal(controller.isCardOpen(), false);
    controller.scheduleOpen();
    assert.equal(controller.isCardOpen(), true);
    controller.closeImmediately();
    assert.equal(controller.isCardOpen(), false);
    assert.deepEqual(changes, [true, false]);
    assert.equal(
      HoverCardOriginStyleResolver.resolve({ placement: "top-start", isRtl: false }),
      "bottom left",
    );
  });

  await it("opens on focus and pointer enter when given a Voloux Button trigger", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(HoverCard, {
          trigger: createElement(Button, { emphasis: "soft" }, "@voloux"),
          content: createElement("div", null, "Button hover details"),
          openDelayMs: 0,
          closeDelayMs: 0,
          portalDisabled: true,
          testId: "btn-hover-card",
        }),
      ),
    );

    try {
      const trigger = tree.getByTestId("btn-hover-card-trigger");
      act(() => {
        trigger.focus();
      });
      const content = tree.getByTestId("btn-hover-card-content");
      assert.ok(content.textContent.includes("Button hover details"));
      assert.equal(trigger.getAttribute("aria-describedby"), content.getAttribute("id"));
    } finally {
      tree.unmount();
    }
  });
});
