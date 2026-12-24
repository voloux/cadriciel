import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { CssVariableResolver } from "../../../../dist/core/native-style/index.js";
import { NativeSurfaceStyleNormalizer } from "../../../../dist/surface/index.web.js";

await describe("CssVariableResolver", async () => {
  await it("prefers a known variable, then the fallback", () => {
    const variables = { "--vx-fill-subtle": "#e0e4ea" };
    assert.equal(
      CssVariableResolver.resolve("var(--vx-fill-subtle, #e5eaf0)", variables),
      "#e0e4ea",
    );
    assert.equal(CssVariableResolver.resolve("var(--vx-fill-subtle)", variables), "#e0e4ea");
    assert.equal(CssVariableResolver.resolve("var(--other, #e5eaf0)", variables), "#e5eaf0");
    assert.equal(CssVariableResolver.resolve(" var( --other , rgb(1, 2, 3) ) "), "rgb(1, 2, 3)");
    assert.equal(CssVariableResolver.resolve("var(--other)", variables), undefined);
  });

  await it("passes every other value through", () => {
    for (const value of ["#ffffff", "calc(1px + var(--gap))", 12, undefined, null]) {
      assert.equal(CssVariableResolver.resolve(value, { "--gap": "4px" }), value);
    }
  });

  await it("resolves the styles of a native surface", () => {
    const normalized = NativeSurfaceStyleNormalizer.normalize(
      { backgroundColor: "var(--vx-fill-subtle, #e5eaf0)", padding: 4 },
      { "--vx-fill-subtle": "#d7dbe2" },
    );
    assert.ok(JSON.stringify(normalized).includes("#d7dbe2"), JSON.stringify(normalized));
    assert.ok(!JSON.stringify(normalized).includes("var("));
  });
});
