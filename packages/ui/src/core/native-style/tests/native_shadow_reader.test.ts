import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { NativeShadowReader } from "../../../../dist/core/native-style/utils/native_shadow_reader.js";

await describe("NativeShadowReader", async () => {
  await it("keeps rings, drop shadows, and inner shadows", () => {
    for (const shadow of [
      "0 0 0 3px #dfeaff",
      "0 1px 0 #7f8791, 0 1px 2px rgba(0, 0, 0, 0.06)",
      "inset 0 -2px 0 0 #000000",
    ]) {
      assert.equal(NativeShadowReader.read(shadow), shadow);
    }
  });

  await it("leaves out what React Native cannot draw", () => {
    const ring = "0 0 0 2px #2563eb";
    assert.equal(NativeShadowReader.read(`0 0 0 9999px rgba(0, 0, 0, 0.5), ${ring}`), ring);
    assert.equal(NativeShadowReader.read(`0 0 4px var(--glow), ${ring}`), ring);
    for (const value of ["none", "0 0 0 1em red", "0 1px 2px oklch(0.5 0.1 180)", undefined]) {
      assert.equal(NativeShadowReader.read(value), undefined, String(value));
    }
  });
});
