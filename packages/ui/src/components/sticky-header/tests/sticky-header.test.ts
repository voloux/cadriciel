import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { StickyHeader } from "../../../../dist/components/sticky-header/index.js";

await describe("StickyHeader", async () => {
  await it("renders transparent inline header at rest and transitions to elevated glass when scrolled", () => {
    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "liquid-glass" } },
        createElement(StickyHeader, { scrollOffset: 0, testId: "app-header" }, "Title"),
      ),
    );

    try {
      const el = view.getByTestId("app-header");
      assert.equal(el.tagName.toLowerCase(), "header");
      assert.equal(el.style.position, "sticky");
      assert.equal(el.getAttribute("data-vx-surface"), "canvas");
      assert.equal(el.getAttribute("data-vx-emphasis"), "ghost");

      view.rerender(
        createElement(
          VolouxProvider,
          { config: { preset: "liquid-glass" } },
          createElement(StickyHeader, { scrollOffset: 32, testId: "app-header" }, "Title"),
        ),
      );

      const pinned = view.getByTestId("app-header");
      assert.equal(pinned.getAttribute("data-vx-surface"), "floating");
      assert.equal(pinned.getAttribute("data-vx-emphasis"), "glass");
    } finally {
      view.unmount();
    }
  });

  await it("merges safe-area insets when safeArea is enabled", () => {
    const view = renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          StickyHeader,
          { scrolled: true, safeArea: true, testId: "safe-header" },
          "Header",
        ),
      ),
    );

    try {
      const safe = view.getByTestId("safe-header-safe-area");
      assert.equal(safe.tagName.length > 0, true);
    } finally {
      view.unmount();
    }
  });
});
