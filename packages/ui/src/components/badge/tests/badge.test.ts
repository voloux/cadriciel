import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Badge,
  BadgeController,
  BadgeModel,
  formatBadgeCount,
} from "../../../../dist/components/badge/index.js";

await describe("Badge", async () => {
  await it("formats numeric counters above max as 99+ and supports anchored children", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Badge,
          { count: 142, testId: "inbox-badge" },
          createElement("span", null, "Inbox"),
        ),
      ),
    );

    try {
      const wrapper = view.getByTestId("inbox-badge");
      assert.ok(wrapper.textContent.includes("Inbox"));
      assert.equal(view.getByTestId("inbox-badge-indicator").textContent, "99+");
    } finally {
      view.unmount();
    }
  });

  await it("renders standalone status pill and dot indicator in SSR", () => {
    const pillHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(Badge, { label: "Beta", tone: "info" }),
      ),
    );
    assert.ok(pillHtml.includes("Beta"));

    const dotHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(Badge, { dot: true, tone: "success", testId: "online-dot" }),
      ),
    );
    assert.ok(dotHtml.includes('data-testid="online-dot"'));
  });

  await it("honors config.defaults.badge emphasis, shape, and uiTransform while preserving dot radius and explicit props", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "elevated",
            defaults: { badge: { emphasis: "outline", shape: "sharp" } },
            typographyScale: { uiTransform: "uppercase" },
          },
        },
        createElement(Badge, { label: "New", testId: "sharp-badge" }),
        createElement(Badge, { label: "Pro", emphasis: "soft", testId: "soft-badge" }),
        createElement(Badge, { dot: true, testId: "dot-badge" }),
      ),
    );

    try {
      const sharpBadge = view.getByTestId("sharp-badge");
      assert.equal(sharpBadge.getAttribute("data-vx-emphasis"), "outline");
      assert.equal(sharpBadge.getAttribute("data-vx-radius"), "0");
      assert.equal(sharpBadge.style.textTransform, "uppercase");

      const softBadge = view.getByTestId("soft-badge");
      assert.equal(softBadge.getAttribute("data-vx-emphasis"), "soft");

      const dotBadge = view.getByTestId("dot-badge");
      assert.equal(dotBadge.getAttribute("data-vx-radius"), "9999");
    } finally {
      view.unmount();
    }
  });

  await it("honors config.defaults.badge.textTransform independently of uiTransform", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "flat", defaults: { badge: { textTransform: "uppercase" } } } },
        createElement(Badge, { label: "Live", testId: "upper-badge" }),
      ),
    );

    try {
      const upperBadge = view.getByTestId("upper-badge");
      assert.equal(upperBadge.style.textTransform, "uppercase");
      assert.equal(upperBadge.style.letterSpacing, "0.04em");
    } finally {
      view.unmount();
    }
  });

  await it("resolves badge content and bump state via BadgeModel and BadgeController", () => {
    const model = new BadgeModel(1);
    const controller = new BadgeController(model);

    assert.equal(formatBadgeCount(120, 99), "99+");
    assert.equal(
      BadgeController.resolveContent({
        isDot: false,
        count: 0,
        showZero: false,
        max: 99,
        label: undefined,
        isStandaloneTextChild: false,
        children: undefined,
      }),
      null,
    );
    controller.syncCount(2, false);
    assert.equal(controller.getState().isBumping, true);
    controller.unmount();
  });

  await it("allows per-instance shape prop to override config.defaults.badge.shape", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", defaults: { badge: { shape: "pill" } } } },
        createElement(Badge, { label: "Beta", shape: "sharp" }),
      ),
    );
    assert.ok(html.includes('data-vx-radius="0"'));
  });

  await it("fills dots under every badge emphasis and gives them an accessible name", () => {
    for (const emphasis of ["solid", "soft", "outline"] as const) {
      const view = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          { config: { preset: "elevated", defaults: { badge: { emphasis } } } },
          createElement(Badge, { ariaLabel: "Online", dot: true, testId: "dot" }),
          createElement(
            Badge,
            { ariaLabel: "3 unread", count: 3, testId: "inbox" },
            createElement("button", { type: "button" }, "Inbox"),
          ),
        ),
      );
      try {
        const dot = view.getByTestId("dot");
        assert.equal(dot.getAttribute("data-vx-emphasis"), "solid", emphasis);
        for (const [testId, name] of [
          ["dot", "Online"],
          ["inbox-indicator", "3 unread"],
        ] as const) {
          assert.equal(view.getByTestId(testId).getAttribute("role"), "img");
          assert.equal(view.getByTestId(testId).getAttribute("aria-label"), name);
        }
        assert.equal(view.getByTestId("inbox").getAttribute("aria-label"), null);
      } finally {
        view.unmount();
      }
    }
  });

  await it("lets long counts grow away from the element they are attached to", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Badge, { count: 1200, testId: "wide" }, createElement("i", null, "Mail")),
      ),
    );
    try {
      const { style } = view.getByTestId("wide-indicator");
      assert.equal(style.insetInlineEnd, "12px");
      assert.equal(style.transform, "translateX(100%)");
      assert.equal(style.maxWidth, "", "it may be wider than the element it is attached to");
    } finally {
      view.unmount();
    }
  });
});
