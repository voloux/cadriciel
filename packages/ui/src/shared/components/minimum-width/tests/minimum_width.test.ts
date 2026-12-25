import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { MinimumWidth } from "../../../../../dist/shared/components/minimum-width/index.js";

await describe("MinimumWidth", async () => {
  await it("asks for its width without insisting on it and takes no height", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        "div",
        null,
        createElement(MinimumWidth, { width: 200 }),
        createElement(MinimumWidth, { width: 200, gap: 8 }),
      ),
    );
    try {
      const [line, lineInGap] = tree.container.firstElementChild?.children ?? [];
      assert.ok(line instanceof HTMLElement && lineInGap instanceof HTMLElement);
      assert.equal(line.style.display, "grid");
      assert.equal(line.style.gridTemplateColumns, "minmax(0, 200px)");
      assert.equal(Number.parseFloat(line.style.height), 0);
      assert.equal(line.style.marginTop, "");
      assert.equal(line.getAttribute("aria-hidden"), "true");
      assert.equal(lineInGap.style.marginTop, "-8px");
    } finally {
      tree.unmount();
    }
  });
});
