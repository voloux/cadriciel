import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { NativeGradientReader } from "../../../../dist/core/native-style/index.js";

await describe("NativeGradientReader", async () => {
  await it("keeps linear and radial gradients", () => {
    const linear = "linear-gradient(135deg, rgba(255, 255, 255, 0.2), transparent)";
    const radial = "radial-gradient(circle at 20% 20%, #ffffff, #000000)";
    assert.equal(NativeGradientReader.read(linear), linear);
    assert.equal(NativeGradientReader.read(`${linear}, ${radial}`), `${linear}, ${radial}`);
  });

  await it("leaves out layers that React Native cannot draw", () => {
    const linear = "linear-gradient(#ffffff, #000000)";
    assert.equal(NativeGradientReader.read(`url(noise.png), ${linear}`), linear);
    for (const value of [
      "url(noise.png)",
      "conic-gradient(#ffffff, #000000)",
      "linear-gradient(var(--a), #000000)",
      "linear-gradient(oklch(0.5 0.1 180), #000000)",
      "none",
      undefined,
    ]) {
      assert.equal(NativeGradientReader.read(value), undefined, String(value));
    }
  });
});
