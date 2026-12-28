import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { ScrimCutout } from "../../../../../dist/primitives/components/scrim-cutout/index.web.js";
import { buildCutoutPath } from "../../../../../dist/primitives/components/scrim-cutout/utils/build_cutout_path.js";

await describe("ScrimCutout", async () => {
  await it("dims everything around its opening", () => {
    const cutout = createElement(
      ScrimCutout,
      {
        color: "rgba(0, 0, 0, 0.5)",
        style: { left: 10, top: 20, width: 100, height: 50, borderRadius: 8 },
        testId: "cutout",
      },
      "Inside",
    );
    const tree = DomTestController.renderWeb(cutout);
    try {
      const opening = tree.getByTestId("cutout");
      assert.equal(opening.textContent, "Inside");
      assert.equal(opening.style.position, "absolute");
      assert.equal(opening.style.boxShadow, "0 0 0 9999px rgba(0, 0, 0, 0.5)");
      assert.equal(opening.style.width, "100px");
    } finally {
      tree.unmount();
    }
    assert.match(DomTestController.renderSsr(cutout), /Inside/u);
  });

  await it("draws the container without the opening on React Native", () => {
    assert.equal(
      buildCutoutPath({ left: 10, top: 20, width: 100, height: 50, borderRadius: "8px" }, 200, 100),
      "M0 0H200V100H0ZM18 20H102A8 8 0 0 1 110 28V62A8 8 0 0 1 102 70H18A8 8 0 0 1 10 62V28A8 8 0 0 1 18 20Z",
    );
    assert.match(
      buildCutoutPath({ left: 10, right: 20, top: 5, bottom: 15 }, 200, 100),
      /^M0 0H200V100H0ZM10 5H180.*V85.*H10.*V5/u,
      "an opening given by its distances from the edges",
    );
    assert.match(
      buildCutoutPath({ left: 0, top: 0, width: 40, height: 40, borderRadius: 9999 }, 80, 80),
      /M20 0H20A20 20 0 0 1 40 20V20A20 20/u,
      "a round opening",
    );
  });
});
