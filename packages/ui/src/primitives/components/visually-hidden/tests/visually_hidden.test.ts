import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { Box } from "../../../../../dist/primitives/components/box/index.web.js";
import { VisuallyHidden } from "../../../../../dist/primitives/components/visually-hidden/index.web.js";

await describe("VisuallyHidden", async () => {
  await it("renders default span and custom element with screen-reader-only styles", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(VisuallyHidden, { testId: "sr-span", id: "sr-id" }, "Screen reader text"),
        createElement(VisuallyHidden, { as: "div", testId: "sr-div" }, "Hidden block"),
      ),
    );

    try {
      const span = tree.getByTestId("sr-span");
      assert.equal(span.tagName, "SPAN");
      assert.equal(span.id, "sr-id");
      assert.equal(span.getAttribute("data-vx-visually-hidden"), "true");
      assert.equal(span.textContent, "Screen reader text");
      assert.equal(span.style.position, "absolute");
      assert.equal(span.style.width, "1px");
      assert.equal(span.style.height, "1px");
      assert.equal(span.style.overflow, "hidden");
      assert.equal(span.style.whiteSpace, "nowrap");
      assert.equal(span.style.pointerEvents, "none");

      const div = tree.getByTestId("sr-div");
      assert.equal(div.tagName, "DIV");
      assert.equal(div.getAttribute("data-vx-visually-hidden"), "true");
    } finally {
      tree.unmount();
    }
  });
});
