import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { NativeTransformResolver } from "../../../../dist/core/native-style/styles/native_transform_resolver.js";

await describe("NativeTransformResolver", async () => {
  await it("reads the point that an element turns around and grows from", () => {
    const cases = [
      ["center", ["50%", "50%", 0]],
      ["left", [0, "50%", 0]],
      ["bottom", ["50%", "100%", 0]],
      ["top right", ["100%", 0, 0]],
      ["right top", ["100%", 0, 0]],
      ["12px 25%", [12, "25%", 0]],
      ["0% 0%", ["0%", "0%", 0]],
    ] as const;
    for (const [origin, expected] of cases) {
      assert.deepEqual(NativeTransformResolver.readOrigin(origin), expected, origin);
    }
    assert.equal(NativeTransformResolver.readOrigin("calc(50% + 4px) 0px"), undefined);
  });

  await it("reads the steps of a transform, and skips those it does not know", () => {
    assert.deepEqual(NativeTransformResolver.read("translate(-50%) scale(1, 0.5) skewX(4deg)"), [
      { translateX: "-50%" },
      { scaleX: 1 },
      { scaleY: 0.5 },
    ]);
    assert.equal(NativeTransformResolver.read("none"), undefined);
  });
});
