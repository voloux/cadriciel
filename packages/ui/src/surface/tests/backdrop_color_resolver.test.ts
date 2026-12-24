import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { BackdropColorResolver } from "../../../dist/surface/index.web.js";

await describe("BackdropColorResolver", async () => {
  await it("flattens a fill onto the color behind it", () => {
    assert.equal(BackdropColorResolver.flatten("#112233", "#ffffff"), "#112233");
    assert.equal(BackdropColorResolver.flatten("rgba(0, 0, 0, 0.5)", "#ffffff"), "#808080");
  });

  await it("shows what is behind a surface without a color of its own", () => {
    for (const fill of [undefined, "transparent", "var(--brand)", "linear-gradient(red, blue)"]) {
      assert.equal(BackdropColorResolver.flatten(fill, "#abcdef"), "#abcdef", String(fill));
    }
  });
});
