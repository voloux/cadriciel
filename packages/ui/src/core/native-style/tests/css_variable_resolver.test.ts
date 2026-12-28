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

  await it("fills in variables inside of longer values and of each other's fallbacks", () => {
    const variables = { "--ring": "#dfeaff", "--gap": "4px" };
    const cases = [
      ["0 0 0 3px var(--ring, #ffffff)", "0 0 0 3px #dfeaff"],
      ["calc(1px + var(--gap))", "calc(1px + 4px)"],
      ["var(--gap) var(--other, 8px)", "4px 8px"],
      ["var(--a, var(--b, color-mix(in srgb, rgba(0, 0, 0, 0.1), hsl(0, 0%, 0%))))", undefined],
    ] as const;
    for (const [value, expected] of cases) {
      assert.equal(
        CssVariableResolver.resolve(value, variables),
        expected ?? "color-mix(in srgb, rgba(0, 0, 0, 0.1), hsl(0, 0%, 0%))",
      );
    }
    assert.equal(CssVariableResolver.resolve("0 0 0 3px var(--other)", variables), undefined);
  });

  await it("passes every other value through", () => {
    for (const value of ["#ffffff", " my-var(--gap) ", 12, undefined, null]) {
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
