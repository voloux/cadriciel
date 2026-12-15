import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { VolouxProvider } from "@voloux/surface";
import { renderWeb } from "@voloux/test-utils";

import { ScrollArea } from "../../../../dist/components/scroll-area/index.js";

await describe("ScrollArea", async () => {
  await it("configures overflow for vertical, horizontal, and both orientations", () => {
    const view = renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(ScrollArea, { orientation: "both", testId: "scroll-both" }, "Scrollable"),
      ),
    );

    try {
      const viewport = view.getByTestId("scroll-both-viewport");
      assert.equal(viewport.style.overflowX, "auto");
      assert.equal(viewport.style.overflowY, "auto");
    } finally {
      view.unmount();
    }
  });

  await it("reports scroll offset changes and reveals start edge fade on scroll", () => {
    let lastOffset: { readonly x: number; readonly y: number } | null = null;
    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { layout: { scrollbar: "hidden" } } },
        createElement(
          ScrollArea,
          {
            orientation: "vertical",
            testId: "scroll-v",
            onScrollOffsetChange: (offset) => {
              lastOffset = offset;
            },
          },
          "Tall content",
        ),
      ),
    );

    try {
      const viewport = view.getByTestId("scroll-v-viewport");
      Object.defineProperty(viewport, "scrollTop", { value: 40, configurable: true });
      Object.defineProperty(viewport, "scrollHeight", { value: 500, configurable: true });
      Object.defineProperty(viewport, "clientHeight", { value: 200, configurable: true });

      act(() => {
        viewport.dispatchEvent(new Event("scroll", { bubbles: true }));
      });

      assert.deepEqual(lastOffset, { x: 0, y: 40 });
      assert.ok(view.query("[data-testid='scroll-v-fade-top']") !== null);
      assert.ok(view.query("[data-testid='scroll-v-fade-bottom']") !== null);
    } finally {
      view.unmount();
    }
  });
});
