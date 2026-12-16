import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { dispatchKey, dispatchPointer, renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { HoverCard } from "../../../../dist/components/hover-card/index.js";

await describe("HoverCard", async () => {
  await it("opens on keyboard focus, stays open across pointer bridge, and closes on Escape", () => {
    const changes: boolean[] = [];

    const tree = renderWeb(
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

      // Leave trigger, then enter content within grace period
      act(() => {
        trigger.dispatchEvent(new MouseEvent("pointerleave", { bubbles: true }));
        content.dispatchEvent(new MouseEvent("pointerenter", { bubbles: true }));
      });
      const stillOpen = document.body.querySelector<HTMLElement>(
        '[data-testid="profile-card-content"]',
      );
      assert.ok(stillOpen !== null);
      assert.ok(stillOpen.textContent.includes("Universal"));

      // Dismiss via Escape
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
    const html = renderSsr(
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

    const pending = renderWeb(renderCard(5000, "pending-card"));
    try {
      const trigger = pending.getByTestId("pending-card-trigger");
      // Leaving before the open delay elapses never opened the card: nothing to report.
      dispatchPointer(trigger, "pointerover");
      dispatchPointer(trigger, "pointerout");
      assert.deepEqual(changes, []);
    } finally {
      pending.unmount();
    }

    const tree = renderWeb(renderCard(0, "esc-card"));
    try {
      const trigger = tree.getByTestId("esc-card-trigger");
      dispatchPointer(trigger, "pointerover");
      assert.ok(document.body.querySelector('[data-testid="esc-card-content"]') !== null);
      assert.deepEqual(changes, [true]);

      dispatchKey(document.body, "Escape");
      assert.equal(document.body.querySelector('[data-testid="esc-card-content"]'), null);
      assert.deepEqual(changes, [true, false]);
    } finally {
      tree.unmount();
    }
  });
});
