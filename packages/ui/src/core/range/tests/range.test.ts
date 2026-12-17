import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { RangeController } from "../../../../dist/core/range/index.js";

await describe("@voloux/ui/core/range", async () => {
  await it("handles dual-thumb snapping, min-gap, crossover, panning, tooltip merge, and non-finite guards", () => {
    const range = new RangeController({
      min: 0,
      max: 100,
      step: 5,
      minGap: 10,
      allowCrossover: true,
      initialValues: [20, 60],
    });
    assert.deepEqual(range.setThumbValue(0, 72), [60, 70]);
    assert.deepEqual(range.panTrack(50), [90, 100]);
    assert.equal(range.shouldMergeTooltips(200, 30), true);

    assert.deepEqual(range.setThumbValue(1, Number.NaN), [90, 100]);
    assert.deepEqual(range.panTrack(Number.NaN), [90, 100]);
    assert.deepEqual(range.setThumbValue(0, Number.POSITIVE_INFINITY), [90, 100]);
    assert.deepEqual(range.getPercentages(), [0.9, 1]);

    const single = new RangeController({ min: 10, max: 20, initialValues: [Number.NaN] });
    assert.deepEqual(single.getValues(), [10]);
    assert.deepEqual(single.setThumbValue(0, Number.NaN), [10]);
  });
});
