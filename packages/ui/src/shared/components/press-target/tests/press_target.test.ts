import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { PressTarget } from "../../../../../dist/shared/components/press-target/index.js";

await describe("PressTarget", async () => {
  await it("covers its container with one named button", () => {
    let presses = 0;
    const onPress = (): void => {
      presses += 1;
    };
    const tree = DomTestController.renderWeb(
      createElement(
        "div",
        null,
        createElement(PressTarget, {
          ariaLabelledBy: "title",
          labelText: "Report",
          onPress,
          testId: "titled",
        }),
        createElement(PressTarget, {
          ariaLabel: "Open report",
          ariaLabelledBy: "title",
          disabled: true,
          labelText: "Report",
          onPress,
          testId: "labeled",
        }),
      ),
    );

    try {
      const titled = tree.getByTestId("titled");
      assert.equal(titled.tagName, "BUTTON");
      assert.equal(titled.style.position, "absolute");
      assert.equal(titled.getAttribute("aria-labelledby"), "title");
      // Where a control cannot point to the title, it still says the same.
      assert.equal(titled.getAttribute("aria-label"), "Report");

      // `aria-labelledby` would win over a label the app chose itself.
      const labeled = tree.getByTestId("labeled");
      assert.equal(labeled.getAttribute("aria-label"), "Open report");
      assert.equal(labeled.getAttribute("aria-labelledby"), null);

      act(() => {
        titled.click();
        labeled.click();
      });
      assert.equal(presses, 1);
    } finally {
      tree.unmount();
    }
  });
});
