import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { CssValueReader } from "../../../../dist/core/mvc/utils/css_value_reader.js";

await describe("CssValueReader", async () => {
  await it("splits values at spaces, but not inside of functions", () => {
    assert.deepEqual(CssValueReader.split("8px  14px"), ["8px", "14px"]);
    assert.deepEqual(CssValueReader.split("calc(100% - (2px + 1px)) auto"), [
      "calc(100% - (2px + 1px))",
      "auto",
    ]);
    assert.deepEqual(CssValueReader.split(""), []);
    assert.deepEqual(CssValueReader.split(8), []);
    assert.equal(CssValueReader.hasSeveralValues("8px 14px"), true);
    assert.equal(CssValueReader.hasSeveralValues("rgba(0, 0, 0, 0.1)"), false);
  });

  await it("splits lists at commas, however deep the functions in them are", () => {
    const gradient = "linear-gradient(rgba(0, 0, 0, 0.1), hsl(calc(1 * (2 + 3)), 10%, 20%))";
    assert.deepEqual(CssValueReader.splitList(`${gradient}, url(noise.png)`), [
      gradient,
      "url(noise.png)",
    ]);
    assert.deepEqual(CssValueReader.splitList("none"), ["none"]);
    assert.deepEqual(CssValueReader.splitList(undefined), []);
  });

  await it("reads one to four sides as CSS does", () => {
    assert.deepEqual(CssValueReader.readSides("1px"), ["1px", "1px", "1px", "1px"]);
    assert.deepEqual(CssValueReader.readSides("1px 2px"), ["1px", "2px", "1px", "2px"]);
    assert.deepEqual(CssValueReader.readSides("1px 2px 3px"), ["1px", "2px", "3px", "2px"]);
    assert.deepEqual(CssValueReader.readSides("1px 2px 3px 4px"), ["1px", "2px", "3px", "4px"]);
    assert.deepEqual(CssValueReader.readSides(8), [8, 8, 8, 8]);
    const ellipse = "10px / 20px";
    assert.deepEqual(CssValueReader.readSides(ellipse), [ellipse, ellipse, ellipse, ellipse]);
  });
});
