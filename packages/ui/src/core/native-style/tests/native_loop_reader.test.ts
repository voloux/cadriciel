import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { NativeLoopReader } from "../../../../dist/core/native-style/index.js";
import { RuntimeCssView } from "../../../../dist/tokens/index.js";

await describe("NativeLoopReader", async () => {
  await it("reads endless animations", () => {
    assert.deepEqual(NativeLoopReader.read({ animation: "vx-spin 0.8s linear infinite" }), {
      times: [0, 1],
      rotate: ["0deg", "360deg"],
      durationMs: 800,
      delayMs: 0,
      isLinear: true,
    });
    const dot = NativeLoopReader.read({
      animation: "vx-bounce-dot 1200ms cubic-bezier(0.4, 0, 0.2, 1) 160ms infinite",
    });
    assert.deepEqual([dot?.durationMs, dot?.delayMs, dot?.isLinear], [1200, 160, false]);
    const second = NativeLoopReader.read({
      animation: "vx-fade-in 200ms ease-out, vx-pulse 2s ease-in-out infinite",
    });
    assert.equal(second?.durationMs, 2000);
  });

  await it("leaves out animations that end, stand still, or are unknown", () => {
    for (const style of [
      {},
      { animation: "none" },
      { animation: "vx-spin 0.8s linear" },
      { animation: "vx-spin 0.8s linear infinite", animationPlayState: "paused" },
      { animation: "app-wiggle 1s infinite" },
      { animation: "vx-spin infinite" },
    ]) {
      assert.equal(NativeLoopReader.read(style), undefined, JSON.stringify(style));
    }
  });

  await it("knows the endless keyframes of the package, with a value for each point in time", () => {
    const css = RuntimeCssView.render();
    for (const name of [
      "spin",
      "pulse",
      "pulse-soft",
      "shimmer",
      "pulse-ring",
      "indeterminate",
      "bounce-dot",
    ]) {
      assert.ok(css.includes(`@keyframes vx-${name} `), name);
      const loop = NativeLoopReader.read({ animation: `vx-${name} 1s infinite` });
      assert.ok(loop !== undefined, name);
      const { times, opacity, rotate, scale, scaleX, shiftX, translateY } = loop;
      for (const list of [opacity, rotate, scale, scaleX, shiftX, translateY]) {
        assert.ok(list === undefined || list.length === times.length, name);
      }
      assert.deepEqual([times[0], times.at(-1)], [0, 1]);
    }
  });
});
