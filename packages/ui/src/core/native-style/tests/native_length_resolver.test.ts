import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { NativeLengthResolver } from "../../../../dist/core/native-style/index.js";

const PHONE = NativeLengthResolver.buildVariables({ width: 400, height: 800 });

await describe("NativeLengthResolver", async () => {
  await it("takes viewport units from the size of the window", () => {
    assert.equal(NativeLengthResolver.resolve("50vh", PHONE), 400);
    assert.equal(NativeLengthResolver.resolve("100dvh", PHONE), 800);
    assert.equal(NativeLengthResolver.resolve("10svw", PHONE), 40);
    assert.equal(NativeLengthResolver.resolve("10vmin", PHONE), 40);
    assert.equal(NativeLengthResolver.resolve("10vmax", PHONE), 80);
    assert.equal(NativeLengthResolver.resolve(".5vw", PHONE), 2);
    assert.equal(NativeLengthResolver.resolve("50vh"), undefined);
  });

  await it("adds up `calc()` and picks from `min()` and `max()`", () => {
    assert.equal(NativeLengthResolver.resolve("calc(100dvh - 48px)", PHONE), 752);
    assert.equal(NativeLengthResolver.resolve("calc(1rem + 4px - 2px)", PHONE), 18);
    assert.equal(NativeLengthResolver.resolve("min(480px, calc(100vw - 32px))", PHONE), 368);
    assert.equal(NativeLengthResolver.resolve("max(480px, 100vw)", PHONE), 480);
  });

  await it("leaves out what only the layout can tell", () => {
    assert.equal(NativeLengthResolver.resolve("min(100%, 84vw)", PHONE), 336);
    assert.equal(NativeLengthResolver.resolve("calc(100% - 8px)", PHONE), undefined);
    assert.equal(NativeLengthResolver.resolve("max(10%, 20%)", PHONE), undefined);
    assert.equal(NativeLengthResolver.resolve("auto", PHONE), undefined);
  });
});
