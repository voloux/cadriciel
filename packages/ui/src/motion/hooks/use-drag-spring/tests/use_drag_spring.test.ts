import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { MotionConfigContext } from "../../../../../dist/motion/context/motion_config_context.js";
import { useDragSpring } from "../../../../../dist/motion/hooks/use-drag-spring/index.js";

import type { DragSpringResult } from "../../../../../dist/motion/index.web.js";

await describe("useDragSpring", async () => {
  await it("tracks drag velocity and settles via RK4 spring", () => {
    let controller: DragSpringResult | undefined;
    const updates: Array<readonly [number, number]> = [];
    let settledCount = 0;

    function useDragHarness(): null {
      controller = useDragSpring({
        onUpdate: (value, velocity) => {
          updates.push([value, velocity]);
        },
        onSettle: () => {
          settledCount += 1;
        },
      });
      return null;
    }

    const rafCallbacks: Array<(timestamp: number) => void> = [];
    const tree = DomTestController.renderWeb(createElement(useDragHarness));
    const originalRaf = globalThis.requestAnimationFrame;
    const originalCancelRaf = globalThis.cancelAnimationFrame;

    try {
      globalThis.requestAnimationFrame = (cb: (timestamp: number) => void): number => {
        rafCallbacks.push(cb);
        return rafCallbacks.length;
      };
      globalThis.cancelAnimationFrame = (): void => undefined;

      assert.ok(controller !== undefined);
      controller.start(0);
      controller.move(20, 100);
      controller.move(60, 120);
      assert.equal(controller.getValue(), 60);
      assert.ok(controller.getVelocity() > 0);

      controller.release(0);
      assert.equal(rafCallbacks.length, 1);

      for (let i = 0; i < 150; i += 1) {
        const frame = rafCallbacks.shift();
        if (frame === undefined) {
          break;
        }
        frame(140 + i * 16);
      }

      assert.ok(updates.length > 2);
      assert.equal(settledCount, 1);
      assert.equal(controller.getValue(), 0);
    } finally {
      globalThis.requestAnimationFrame = originalRaf;
      globalThis.cancelAnimationFrame = originalCancelRaf;
      tree.unmount();
    }
  });

  await it("settles immediately under reduced motion and halts animation on cancel", () => {
    let controller: DragSpringResult | undefined;
    const updates: Array<readonly [number, number]> = [];
    let settledCount = 0;

    function useDragHarness(): null {
      controller = useDragSpring({
        onUpdate: (value, velocity) => {
          updates.push([value, velocity]);
        },
        onSettle: () => {
          settledCount += 1;
        },
      });
      return null;
    }

    const rafCallbacks: Array<(timestamp: number) => void> = [];
    const tree = DomTestController.renderWeb(
      createElement(
        MotionConfigContext,
        { value: { reducedMotion: "instant" } },
        createElement(useDragHarness),
      ),
    );
    const originalRaf = globalThis.requestAnimationFrame;
    const originalCancelRaf = globalThis.cancelAnimationFrame;

    try {
      globalThis.requestAnimationFrame = (cb: (timestamp: number) => void): number => {
        rafCallbacks.push(cb);
        return rafCallbacks.length;
      };
      globalThis.cancelAnimationFrame = (): void => undefined;

      assert.ok(controller !== undefined);
      controller.start(50);
      controller.release(0);
      assert.equal(rafCallbacks.length, 0);
      assert.equal(settledCount, 1);
      assert.equal(controller.getValue(), 0);
      assert.deepEqual(updates.at(-1), [0, 0]);

      // Switching back to normal motion allows cancel() to halt pending frames
      tree.rerender(
        createElement(
          MotionConfigContext,
          { value: { reducedMotion: "system" } },
          createElement(useDragHarness),
        ),
      );
      controller.start(80);
      controller.release(0);
      assert.equal(rafCallbacks.length, 1);
      controller.cancel();
      const pendingFrame = rafCallbacks.shift();
      const countBeforeStaleFrame = updates.length;
      pendingFrame?.(200);
      assert.equal(updates.length, countBeforeStaleFrame);
    } finally {
      globalThis.requestAnimationFrame = originalRaf;
      globalThis.cancelAnimationFrame = originalCancelRaf;
      tree.unmount();
    }
  });
});
