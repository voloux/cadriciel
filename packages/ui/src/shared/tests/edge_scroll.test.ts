import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DomTestController } from "@voloux/test-utils";

import { EdgeScrollController } from "../../../dist/shared/index.js";

const FRAME_MS = 1000 / 60;

const SIZES = { scrollWidth: 500, clientWidth: 200, scrollHeight: 100, clientHeight: 100 };

/** Collects the frames that a browser or React Native would draw. */
function trackFrames(): { readonly draw: (timeMs: number) => boolean; readonly stop: () => void } {
  const frames: Array<(timeMs: number) => void> = [];
  const names = ["requestAnimationFrame", "cancelAnimationFrame"] as const;
  const originals = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
  Object.defineProperty(globalThis, "requestAnimationFrame", {
    configurable: true,
    value: (callback: (timeMs: number) => void) => frames.push(callback),
  });
  Object.defineProperty(globalThis, "cancelAnimationFrame", {
    configurable: true,
    value: () => {
      frames.length = 0;
    },
  });
  return {
    draw: (timeMs) => {
      const frame = frames.shift();
      frame?.(timeMs);
      return frame !== undefined;
    },
    stop: () => {
      for (const [index, name] of names.entries()) {
        const original = originals[index];
        if (original === undefined) {
          Reflect.deleteProperty(globalThis, name);
        } else {
          Object.defineProperty(globalThis, name, original);
        }
      }
    },
  };
}

await describe("EdgeScrollController", async () => {
  await it("goes on scrolling while the pointer is held near an edge, up to the end", () => {
    const frames = trackFrames();
    const area = {
      ...SIZES,
      scrollLeft: 0,
      scrollTop: 0,
      measure: (report: (...bounds: readonly number[]) => void): void => {
        report(0, 0, 200, 100, 0, 0);
      },
      scrollTo: ({ x }: { readonly x: number }): void => {
        area.scrollLeft = x;
      },
    };
    const scroller = new EdgeScrollController();
    const seen: number[] = [];
    const hold = (pointerPos: number, edgePx = 48): void => {
      scroller.follow({
        axis: "x",
        edgePx,
        pointerPos,
        onScroll: () => {
          seen.push(scroller.readDistance().x);
        },
      });
    };
    try {
      scroller.begin(area, false);
      hold(100);
      hold(200, 0);
      assert.ok(!frames.draw(0), "nothing to do in the middle or without an edge");

      hold(200);
      hold(200);
      frames.draw(0);
      frames.draw(FRAME_MS);
      assert.deepEqual(seen, [16, 32], "one step in a frame, however often the pointer moves");
      frames.draw(3 * FRAME_MS);
      assert.equal(area.scrollLeft, 64, "a late frame makes a longer step");

      // A dragged item that stands over the end would make the content longer.
      area.scrollWidth = 900;
      let timeMs = 3 * FRAME_MS;
      while (frames.draw(timeMs)) {
        timeMs += FRAME_MS;
      }
      assert.equal(area.scrollLeft, 300);
      assert.equal(seen.at(-1), 300);

      // On React Native, a box that scrolls is a view around the scroll view.
      scroller.begin({ firstElementChild: area }, false);
      hold(0);
      frames.draw(timeMs);
      assert.equal(area.scrollLeft, 284);
      scroller.end();
      assert.ok(!frames.draw(timeMs), "the end of the drag stops it");
    } finally {
      frames.stop();
    }
  });

  await it("counts from the right in browsers, and from the edges in sight", () => {
    const env = DomTestController.createDomEnv();
    const frames = trackFrames();
    try {
      const area = env.document.createElement("div");
      const offset = { left: 0 };
      Object.defineProperties(area, {
        ...Object.fromEntries(Object.entries(SIZES).map(([key, value]) => [key, { value }])),
        scrollLeft: { get: () => offset.left },
        scrollTo: {
          value: ({ left }: { readonly left: number }) => {
            offset.left = left;
          },
        },
        // It reaches out of the window, which is 1024px wide.
        getBoundingClientRect: {
          value: () => ({ left: 900, top: 0, width: 200, height: 100, right: 1100, bottom: 100 }),
        },
      });
      const scroller = new EdgeScrollController();
      const hold = (pointerPos: number): void => {
        scroller.follow({ axis: "x", edgePx: 48, pointerPos, onScroll: () => undefined });
      };
      scroller.begin(area, true);
      hold(900);
      frames.draw(0);
      assert.equal(offset.left, -16);
      scroller.end();

      scroller.begin(area, true);
      hold(1024);
      frames.draw(0);
      assert.equal(offset.left, 0);
      frames.draw(FRAME_MS);
      assert.ok(!frames.draw(2 * FRAME_MS), "it is back at the start");
    } finally {
      frames.stop();
      env.dispose();
    }
  });
});
