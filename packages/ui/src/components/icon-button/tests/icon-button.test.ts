import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { StructuralIcon } from "@voloux/primitives";
import { VolouxProvider } from "@voloux/surface";
import { renderSsr, renderWeb } from "@voloux/test-utils";

import { IconButton } from "../../../../dist/components/icon-button/index.js";

await describe("IconButton", async () => {
  await it("renders mandatory aria-label, swaps activeIcon, and reveals tooltip on focus", () => {
    let pressCount = 0;
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(IconButton, {
          ariaLabel: "Favorite item",
          icon: createElement(StructuralIcon, { name: "star", testId: "icon-rest" }),
          activeIcon: createElement(StructuralIcon, { name: "check", testId: "icon-active" }),
          active: true,
          shape: "circle",
          tooltip: "Saved to favorites",
          testId: "fav-btn",
          onPress: () => {
            pressCount += 1;
          },
        }),
      ),
    );

    try {
      const btn = tree.getByTestId("fav-btn");
      assert.equal(btn.getAttribute("aria-label"), "Favorite item");
      assert.equal(btn.getAttribute("aria-pressed"), "true");
      assert.equal(tree.getByTestId("icon-active").getAttribute("data-vx-icon"), "check");

      act(() => {
        btn.focus();
      });
      const tooltip = tree.container.querySelector('[role="tooltip"]');
      assert.ok(tooltip !== null);
      assert.equal(tooltip.textContent, "Saved to favorites");

      act(() => {
        btn.click();
      });
      assert.equal(pressCount, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("renders squircle shape in SSR without browser globals", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "liquid-glass" } },
        createElement(IconButton, {
          ariaLabel: "Search",
          icon: createElement(StructuralIcon, { name: "search" }),
          shape: "squircle",
          size: "sm",
        }),
      ),
    );
    assert.ok(html.includes('aria-label="Search"'));
  });
});
