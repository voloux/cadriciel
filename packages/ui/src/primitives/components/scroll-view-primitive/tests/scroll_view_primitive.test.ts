import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Box } from "../../../../../dist/primitives/components/box/index.web.js";
import { ScrollViewPrimitive } from "../../../../../dist/primitives/components/scroll-view-primitive/index.web.js";

await describe("ScrollViewPrimitive", async () => {
  await it("renders horizontal overflow styles and contentStyle wrapper", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        ScrollViewPrimitive,
        { testId: "scroller", horizontal: true, contentStyle: { display: "flex", gap: 8 } },
        createElement(Box, { testId: "scroll-child" }, "Item"),
      ),
    );

    try {
      const scroller = tree.getByTestId("scroller");
      assert.equal(scroller.style.overflowX, "auto");
      assert.equal(scroller.style.overflowY, "hidden");
      assert.equal(tree.getByTestId("scroll-child").textContent, "Item");
    } finally {
      tree.unmount();
    }
  });

  await it("applies explicit scrollbar styles and inherits VolouxProvider layout.scrollbar with tabIndex", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { layout: { scrollbar: "overlay-thin" } } },
        createElement(
          ScrollViewPrimitive,
          { scrollbar: "overlay-thin", testId: "scroll-thin" },
          "Thin",
        ),
        createElement(
          ScrollViewPrimitive,
          { scrollbar: "hidden", testId: "scroll-hidden" },
          "Hidden",
        ),
        createElement(ScrollViewPrimitive, { testId: "ctx-scroll" }, "Scrollable"),
      ),
    );

    try {
      assert.equal(tree.getByTestId("scroll-thin").style.scrollbarWidth, "thin");
      assert.equal(tree.getByTestId("scroll-hidden").style.scrollbarWidth, "none");

      const scroller = tree.getByTestId("ctx-scroll");
      assert.equal(scroller.getAttribute("data-vx-scrollbar"), "overlay-thin");
      assert.equal(scroller.getAttribute("tabindex"), "0");
      assert.equal(scroller.getAttribute("data-vx-focus-ring"), "inside");
    } finally {
      tree.unmount();
    }
  });
});
