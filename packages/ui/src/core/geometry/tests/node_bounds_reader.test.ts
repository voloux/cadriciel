import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { NodeBoundsReader } from "../../../../dist/core/index.js";

const BOUNDS = { left: 10, top: 20, width: 30, height: 40, right: 40, bottom: 60 };

void describe("core/geometry NodeBoundsReader", async () => {
  await it("measures elements of a browser", () => {
    assert.deepEqual(NodeBoundsReader.read({ getBoundingClientRect: () => BOUNDS }), BOUNDS);
    assert.deepEqual(
      NodeBoundsReader.read({
        getBoundingClientRect: () => ({ left: 10, top: 20, right: 40, bottom: 60 }),
      }),
      BOUNDS,
    );
  });

  await it("measures views of React Native where touches see them", () => {
    const view = {
      measure: (onMeasure: (...values: readonly number[]) => void): void => {
        onMeasure(1, 2, 30, 40, 10, 20);
      },
    };
    assert.deepEqual(NodeBoundsReader.read(view), BOUNDS);
    // Since 0.82, views have both. Touches do not count the place of the app in the window.
    const inWindow = { getBoundingClientRect: () => ({ ...BOUNDS, top: 64 }) };
    assert.deepEqual(NodeBoundsReader.read({ ...view, ...inWindow }), BOUNDS);
    const old = { measure: (): void => undefined };
    assert.equal(NodeBoundsReader.read(old), null, "the old architecture answers later");
  });

  await it("reports nothing for anything else", () => {
    for (const node of [null, undefined, 7, {}, { getBoundingClientRect: () => null }]) {
      assert.equal(NodeBoundsReader.read(node), null);
    }
  });
});
