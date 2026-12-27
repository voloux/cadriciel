import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { Box } from "../../../../../dist/primitives/components/box/index.web.js";
import { KeyboardHeightController } from "../../../../../dist/primitives/controllers/keyboard_height_controller.js";
import { useKeyboardHeight } from "../../../../../dist/primitives/hooks/use-keyboard-height/index.web.js";

import type { ReactElement } from "react";

function useKeyboardHeightHarness(): ReactElement {
  const keyboardHeight = useKeyboardHeight();
  return createElement(Box, { testId: "kb-height" }, `kb:${String(keyboardHeight)}`);
}

await describe("useKeyboardHeight", async () => {
  await it("returns 0 by default on web and SSR and computes visualViewport delta", () => {
    const tree = DomTestController.renderWeb(createElement(useKeyboardHeightHarness));
    try {
      assert.equal(tree.getByTestId("kb-height").textContent, "kb:0");
    } finally {
      tree.unmount();
    }

    const ssrHtml = DomTestController.renderSsr(createElement(useKeyboardHeightHarness));
    assert.ok(ssrHtml.includes("kb:0"));

    assert.equal(KeyboardHeightController.computeVisualViewportHeight(800, 500, 0), 300);
    assert.equal(KeyboardHeightController.computeVisualViewportHeight(800, 780, 0), 0);
  });

  await it("does not take a page that is zoomed with two fingers for an open keyboard", () => {
    assert.equal(KeyboardHeightController.computeVisualViewportHeight(800, 400, 0, 2), 0);
    assert.equal(KeyboardHeightController.computeVisualViewportHeight(800, 400, 250, 2), 0);
    // A keyboard of 300 pixels over a page of twice the size leaves half of the other 500.
    assert.equal(KeyboardHeightController.computeVisualViewportHeight(800, 250, 100, 2), 300);
  });
});
