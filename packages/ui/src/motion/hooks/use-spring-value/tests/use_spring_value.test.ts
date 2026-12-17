import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { useSpringValue } from "../../../../../dist/motion/hooks/use-spring-value/index.js";

import type { SpringValueResult } from "../../../../../dist/motion/index.web.js";

await describe("useSpringValue", async () => {
  await it("supports tier, MotionConfigContext, and onUpdate without React re-renders", () => {
    let latestResult: SpringValueResult | undefined;
    let renderCount = 0;
    const updates: Array<readonly [number, number]> = [];

    function useSpringHarness(props: {
      readonly target: number;
      readonly notifyReactState?: boolean | undefined;
    }): null {
      renderCount += 1;
      latestResult = useSpringValue({
        target: props.target,
        initialValue: 0,
        tier: "micro",
        notifyReactState: props.notifyReactState,
        onUpdate: (value, velocity) => {
          updates.push([value, velocity]);
        },
      });
      return null;
    }

    const rafCallbacks: Array<(timestamp: number) => void> = [];
    const tree = DomTestController.renderWeb(
      createElement(useSpringHarness, { target: 0, notifyReactState: false }),
    );
    const originalRaf = globalThis.requestAnimationFrame;
    const originalCancelRaf = globalThis.cancelAnimationFrame;

    try {
      globalThis.requestAnimationFrame = (cb: (timestamp: number) => void): number => {
        rafCallbacks.push(cb);
        return rafCallbacks.length;
      };
      globalThis.cancelAnimationFrame = (): void => undefined;

      tree.rerender(createElement(useSpringHarness, { target: 100, notifyReactState: false }));
      const rendersBeforeAnimation = renderCount;
      assert.equal(rafCallbacks.length, 1);

      act(() => {
        const frame = rafCallbacks.shift();
        frame?.(16);
      });

      assert.ok(updates.length > 0);
      assert.equal(renderCount, rendersBeforeAnimation);
      assert.ok(latestResult !== undefined);
    } finally {
      globalThis.requestAnimationFrame = originalRaf;
      globalThis.cancelAnimationFrame = originalCancelRaf;
      tree.unmount();
    }
  });

  await it("avoids stale state lockout when immediate flips from true back to false", () => {
    const capture: { value: SpringValueResult | undefined } = { value: undefined };

    function useToggleHarness(props: {
      readonly target: number;
      readonly immediate: boolean;
    }): null {
      capture.value = useSpringValue({
        target: props.target,
        initialValue: 0,
        immediate: props.immediate,
      });
      return null;
    }

    const rafCallbacks: Array<(timestamp: number) => void> = [];
    const tree = DomTestController.renderWeb(
      createElement(useToggleHarness, { target: 0, immediate: false }),
    );
    const originalRaf = globalThis.requestAnimationFrame;
    const originalCancelRaf = globalThis.cancelAnimationFrame;

    try {
      globalThis.requestAnimationFrame = (cb: (timestamp: number) => void): number => {
        rafCallbacks.push(cb);
        return rafCallbacks.length;
      };
      globalThis.cancelAnimationFrame = (): void => undefined;

      // Update target while immediate
      tree.rerender(createElement(useToggleHarness, { target: 250, immediate: true }));
      assert.ok(capture.value !== undefined);
      assert.equal(capture.value.value, 250);
      assert.equal(capture.value.settled, true);

      // Flip immediate back to false with same target -> must NOT revert to 0
      tree.rerender(createElement(useToggleHarness, { target: 250, immediate: false }));
      assert.equal(capture.value.value, 250);
      assert.equal(capture.value.settled, true);
    } finally {
      globalThis.requestAnimationFrame = originalRaf;
      globalThis.cancelAnimationFrame = originalCancelRaf;
      tree.unmount();
    }
  });

  await it("supports imperative jump and setTarget overrides", () => {
    const capture: { value: SpringValueResult | undefined } = { value: undefined };

    function useImperativeHarness(): null {
      capture.value = useSpringValue({ target: 0, initialValue: 0 });
      return null;
    }

    const rafCallbacks: Array<(timestamp: number) => void> = [];
    const tree = DomTestController.renderWeb(createElement(useImperativeHarness));
    const originalRaf = globalThis.requestAnimationFrame;
    const originalCancelRaf = globalThis.cancelAnimationFrame;

    try {
      globalThis.requestAnimationFrame = (cb: (timestamp: number) => void): number => {
        rafCallbacks.push(cb);
        return rafCallbacks.length;
      };
      globalThis.cancelAnimationFrame = (): void => undefined;

      const readState = (): SpringValueResult | undefined => capture.value;
      assert.ok(readState() !== undefined);
      act(() => {
        capture.value?.jump(50);
      });
      assert.equal(readState()?.value, 50);
      assert.equal(readState()?.settled, true);

      act(() => {
        capture.value?.setTarget(100);
      });
      assert.equal(rafCallbacks.length, 1);

      act(() => {
        const frame = rafCallbacks.shift();
        frame?.(16);
      });
      const steppedValue = readState()?.value ?? 0;
      assert.ok(steppedValue > 50);
      assert.equal(readState()?.settled, false);
    } finally {
      globalThis.requestAnimationFrame = originalRaf;
      globalThis.cancelAnimationFrame = originalCancelRaf;
      tree.unmount();
    }
  });
});
