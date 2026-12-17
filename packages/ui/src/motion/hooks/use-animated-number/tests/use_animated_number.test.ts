import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { MotionConfigContext } from "../../../../../dist/motion/context/motion_config_context.js";
import { useAnimatedNumber } from "../../../../../dist/motion/hooks/use-animated-number/index.js";

await describe("useAnimatedNumber", async () => {
  await it("interpolates numbers via RK4 spring and respects reduced motion", () => {
    const capture = { value: -1 };

    function useAnimatedNumberHarness(props: {
      readonly target: number;
      readonly disabled?: boolean | undefined;
      readonly reducedMotion?: "system" | "fade" | "instant" | undefined;
    }): null {
      capture.value = useAnimatedNumber(props.target, {
        disabled: props.disabled,
        reducedMotion: props.reducedMotion,
      });
      return null;
    }

    const ssrHtml = DomTestController.renderSsr(
      createElement(() => {
        const val = useAnimatedNumber(42);
        return createElement("span", null, String(val));
      }),
    );
    assert.ok(ssrHtml.includes(">42<"));

    const rafCallbacks: Array<(timestamp: number) => void> = [];
    const tree = DomTestController.renderWeb(
      createElement(useAnimatedNumberHarness, { target: 0 }),
    );
    const originalRaf = globalThis.requestAnimationFrame;
    const originalCancelRaf = globalThis.cancelAnimationFrame;
    try {
      globalThis.requestAnimationFrame = (cb: (timestamp: number) => void): number => {
        rafCallbacks.push(cb);
        return rafCallbacks.length;
      };
      globalThis.cancelAnimationFrame = (): void => undefined;

      const readValue = (): number => capture.value;
      assert.equal(readValue(), 0);

      tree.rerender(createElement(useAnimatedNumberHarness, { target: 100 }));
      assert.equal(rafCallbacks.length, 1);

      let now = 1000;
      act(() => {
        const frame1 = rafCallbacks.shift();
        frame1?.(now);
      });
      const afterFrame1 = readValue();
      assert.ok(afterFrame1 > 0 && afterFrame1 < 100);

      // Advance several frames and verify convergence toward 100
      for (let i = 0; i < 80; i += 1) {
        const frame = rafCallbacks.shift();
        if (frame === undefined) {
          break;
        }
        now += 16;
        const frameTime = now;
        act(() => {
          frame(frameTime);
        });
      }
      assert.ok(readValue() > afterFrame1);
      assert.equal(readValue(), 100);

      tree.rerender(createElement(useAnimatedNumberHarness, { target: 250, disabled: true }));
      assert.equal(capture.value, 250);

      tree.rerender(
        createElement(useAnimatedNumberHarness, { target: 500, reducedMotion: "instant" }),
      );
      assert.equal(capture.value, 500);
    } finally {
      globalThis.requestAnimationFrame = originalRaf;
      globalThis.cancelAnimationFrame = originalCancelRaf;
      tree.unmount();
    }
  });

  await it("avoids stale state lockout when disabled flips from true back to false", () => {
    const capture = { value: -1 };

    function useToggleHarness(props: {
      readonly target: number;
      readonly disabled: boolean;
    }): null {
      capture.value = useAnimatedNumber(props.target, { disabled: props.disabled });
      return null;
    }

    const rafCallbacks: Array<(timestamp: number) => void> = [];
    const tree = DomTestController.renderWeb(
      createElement(useToggleHarness, { target: 0, disabled: false }),
    );
    const originalRaf = globalThis.requestAnimationFrame;
    const originalCancelRaf = globalThis.cancelAnimationFrame;

    try {
      globalThis.requestAnimationFrame = (cb: (timestamp: number) => void): number => {
        rafCallbacks.push(cb);
        return rafCallbacks.length;
      };
      globalThis.cancelAnimationFrame = (): void => undefined;

      // Update target while disabled
      tree.rerender(createElement(useToggleHarness, { target: 250, disabled: true }));
      assert.equal(capture.value, 250);

      // Flip disabled back to false with same target -> must NOT revert to 0
      tree.rerender(createElement(useToggleHarness, { target: 250, disabled: false }));
      assert.equal(capture.value, 250);
    } finally {
      globalThis.requestAnimationFrame = originalRaf;
      globalThis.cancelAnimationFrame = originalCancelRaf;
      tree.unmount();
    }
  });

  await it("jumps immediately without scheduling rAF when MotionConfigContext.systemReducedMotion is true", () => {
    const capture = { value: -1 };

    function useReducedHarness(props: { readonly target: number }): null {
      capture.value = useAnimatedNumber(props.target);
      return null;
    }

    const rafCallbacks: Array<(timestamp: number) => void> = [];
    const tree = DomTestController.renderWeb(
      createElement(
        MotionConfigContext,
        { value: { systemReducedMotion: true } },
        createElement(useReducedHarness, { target: 0 }),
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

      tree.rerender(
        createElement(
          MotionConfigContext,
          { value: { systemReducedMotion: true } },
          createElement(useReducedHarness, { target: 100 }),
        ),
      );

      assert.equal(capture.value, 100);
      assert.equal(rafCallbacks.length, 0);
    } finally {
      globalThis.requestAnimationFrame = originalRaf;
      globalThis.cancelAnimationFrame = originalCancelRaf;
      tree.unmount();
    }
  });
});
