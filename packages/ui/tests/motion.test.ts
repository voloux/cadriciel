import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, useRef } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  AudioContextController,
  MotionConfigContext,
  MotionTimingController,
  MotionView,
  SpringSolverController,
  useAnimatedNumber,
  useCollapsible,
  useDragSpring,
  useHaptics,
  useMotionTransition,
  usePresence,
  usePressMotion,
  useSlidingIndicator,
  useSpringValue,
  useTactileAudio,
} from "../dist/motion/index.web.js";

import type {
  CollapsibleResult,
  DragSpringResult,
  HapticEvent,
  HapticsController,
  MotionTransitionResult,
  PresenceResult,
  PressMotionResult,
  SlidingIndicatorResult,
  SpringConfig,
  SpringState,
  SpringValueResult,
  TactileAudioController,
} from "../dist/motion/index.web.js";

const STANDARD_SPRING: SpringConfig = { stiffness: 320, damping: 28, mass: 1 };
const PLAYFUL_SPRING: SpringConfig = { stiffness: 290, damping: 14, mass: 1 };

function makeRect(x: number, y: number, width: number, height: number): DOMRect {
  return {
    x,
    y,
    left: x,
    top: y,
    right: x + width,
    bottom: y + height,
    width,
    height,
    toJSON: (): Record<string, unknown> => ({ x, y, width, height }),
  };
}

await describe("@voloux/ui/motion", async () => {
  await it("converges an RK4 spring to the target and computes realistic settling duration", () => {
    let state: SpringState = { value: 0, velocity: 0, settled: false };

    for (let step = 0; step < 300 && !state.settled; step += 1) {
      state = SpringSolverController.solveSpringStep(state, 1, STANDARD_SPRING, 1 / 120);
    }

    assert.equal(state.settled, true);
    assert.equal(state.value, 1);
    assert.equal(state.velocity, 0);

    const durationMs = SpringSolverController.computeSpringDuration(STANDARD_SPRING);
    assert.ok(durationMs > 100 && durationMs < 2000);
  });

  await it("preserves velocity when reversing target mid-flight", () => {
    let state: SpringState = { value: 0, velocity: 0, settled: false };

    for (let step = 0; step < 12; step += 1) {
      state = SpringSolverController.solveSpringStep(state, 1, STANDARD_SPRING, 1 / 120);
    }

    const forwardVelocity = state.velocity;
    assert.ok(forwardVelocity > 0);

    const reversedStep = SpringSolverController.solveSpringStep(state, 0, STANDARD_SPRING, 1 / 120);
    assert.ok(reversedStep.value > state.value);
    assert.ok(reversedStep.velocity < forwardVelocity);

    let settledState = reversedStep;
    for (let step = 0; step < 300 && !settledState.settled; step += 1) {
      settledState = SpringSolverController.solveSpringStep(
        settledState,
        0,
        STANDARD_SPRING,
        1 / 120,
      );
    }

    assert.equal(settledState.settled, true);
    assert.equal(settledState.value, 0);
  });

  await it("generates sampled keyframes and CSS linear() timing string", () => {
    const result = SpringSolverController.computeSpringKeyframes(PLAYFUL_SPRING, 20);

    assert.equal(result.keyframes.length, 20);
    assert.equal(result.keyframes[0], 0);
    assert.equal(result.keyframes.at(-1), 1);
    assert.ok(result.cssLinear.startsWith("linear(0, "));
    assert.ok(result.cssLinear.endsWith(", 1)"));
    assert.ok(result.durationMs > 0);

    let hasOvershoot = false;
    for (const point of result.keyframes) {
      if (point > 1) {
        hasOvershoot = true;
      }
    }
    assert.equal(hasOvershoot, true);
  });

  await it("degrades motion timing according to reducedMotion and durationScale and caches results", () => {
    const springTiming = MotionTimingController.resolveMotionTiming({
      spring: STANDARD_SPRING,
      durationScale: 1,
      reducedMotion: "system",
      systemReducedMotion: false,
    });
    assert.equal(springTiming.mode, "spring");
    assert.ok(springTiming.cssTimingFunction.startsWith("linear("));
    assert.ok(springTiming.durationMs > 0);

    const cachedTiming = MotionTimingController.resolveMotionTiming({
      spring: STANDARD_SPRING,
      durationScale: 1,
      reducedMotion: "system",
      systemReducedMotion: false,
    });
    assert.equal(cachedTiming, springTiming);

    // Rest thresholds change when the spring settles, so they must not share a cache entry
    const looseRestTiming = MotionTimingController.resolveMotionTiming({
      spring: { ...STANDARD_SPRING, restDelta: 0.2, restSpeed: 5 },
      durationScale: 1,
      reducedMotion: "system",
      systemReducedMotion: false,
    });
    assert.notEqual(looseRestTiming, springTiming);
    assert.ok(looseRestTiming.durationMs < springTiming.durationMs);

    // Exercise cache eviction beyond 256 entries
    for (let i = 0; i < 270; i += 1) {
      const entry = MotionTimingController.resolveMotionTiming({
        spring: { stiffness: 200 + i, damping: 24, mass: 1 },
        durationScale: 1,
      });
      assert.equal(entry.mode, "spring");
    }

    const systemFade = MotionTimingController.resolveMotionTiming({
      spring: STANDARD_SPRING,
      durationScale: 1,
      reducedMotion: "system",
      systemReducedMotion: true,
    });
    assert.equal(systemFade.mode, "fade");
    assert.equal(systemFade.durationMs, 150);
    assert.equal(systemFade.cssTimingFunction, "ease-out");

    const explicitFade = MotionTimingController.resolveMotionTiming({
      durationScale: 0.5,
      reducedMotion: "fade",
    });
    assert.equal(explicitFade.mode, "fade");
    assert.equal(explicitFade.durationMs, 75);

    const instant = MotionTimingController.resolveMotionTiming({ reducedMotion: "instant" });
    assert.equal(instant.mode, "instant");
    assert.equal(instant.durationMs, 0);

    const zeroScale = MotionTimingController.resolveMotionTiming({ durationScale: 0 });
    assert.equal(zeroScale.mode, "instant");
    assert.equal(zeroScale.durationMs, 0);
  });

  await it("detects CSS motion support via HTMLElement.prototype.getAnimations", () => {
    assert.equal(MotionTimingController.supportsCssMotion(), false);

    const tree = DomTestController.renderWeb(createElement("div", null, "probe"));
    const originalUserAgent = navigator.userAgent;
    try {
      // Happy-DOM reports false despite having getAnimations
      assert.equal(MotionTimingController.supportsCssMotion(), false);

      Object.defineProperty(navigator, "userAgent", {
        configurable: true,
        value: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/130.0.0.0 Safari/537.36",
      });
      assert.equal(MotionTimingController.supportsCssMotion(), true);
    } finally {
      Object.defineProperty(navigator, "userAgent", {
        configurable: true,
        value: originalUserAgent,
      });
      tree.unmount();
    }
  });

  await it("gates web haptics by intensity none and scales patterns by intensity", () => {
    const calls: Array<number | number[]> = [];
    let controller: HapticsController | undefined;
    let scalarDisabledController: HapticsController | undefined;

    function useHapticsHarness(props: {
      readonly intensity: "none" | "subtle" | "standard" | "crisp";
    }): null {
      controller = useHaptics({ intensity: props.intensity, minIntervalMs: 0 });
      scalarDisabledController = useHaptics("none");
      return null;
    }

    const tree = DomTestController.renderWeb(
      createElement(useHapticsHarness, { intensity: "none" }),
    );
    try {
      Object.defineProperty(globalThis.navigator, "vibrate", {
        configurable: true,
        writable: true,
        value: (pattern: number | number[]): boolean => {
          calls.push(pattern);
          return true;
        },
      });

      assert.ok(controller !== undefined);
      assert.ok(scalarDisabledController !== undefined);
      controller.trigger("selection");
      scalarDisabledController.trigger("impactLight");
      assert.equal(calls.length, 0);

      tree.rerender(createElement(useHapticsHarness, { intensity: "subtle" }));
      const allEvents: readonly HapticEvent[] = [
        "selection",
        "impactLight",
        "impactMedium",
        "success",
        "warningError",
      ];
      for (const event of allEvents) {
        controller.trigger(event);
      }
      assert.equal(calls.length, 5);
      assert.deepEqual(calls[0], [5]);

      tree.rerender(createElement(useHapticsHarness, { intensity: "crisp" }));
      controller.trigger("selection");
      assert.deepEqual(calls[5], [11]);

      controller.cancel();
      assert.equal(calls[6], 0);
    } finally {
      tree.unmount();
    }
  });

  await it("computes press and hover motion respecting reducedMotion and disabled", () => {
    let latest: PressMotionResult | undefined;

    function usePressMotionHarness(props: {
      readonly pressed: boolean;
      readonly hovered?: boolean | undefined;
      readonly disabled?: boolean | undefined;
      readonly reducedMotion?: boolean | undefined;
    }): null {
      latest = usePressMotion(props);
      return null;
    }

    const tree = DomTestController.renderWeb(
      createElement(usePressMotionHarness, { pressed: true }),
    );
    try {
      assert.deepEqual(latest, { scale: 0.97, opacity: 0.92, translateY: 0 });

      tree.rerender(createElement(usePressMotionHarness, { pressed: true, reducedMotion: true }));
      assert.deepEqual(latest, { scale: 1, opacity: 0.92, translateY: 0 });

      tree.rerender(createElement(usePressMotionHarness, { pressed: false, hovered: true }));
      assert.deepEqual(latest, { scale: 1, opacity: 1, translateY: -2 });

      tree.rerender(
        createElement(usePressMotionHarness, { pressed: true, hovered: true, disabled: true }),
      );
      assert.deepEqual(latest, { scale: 1, opacity: 1, translateY: 0 });
    } finally {
      tree.unmount();
    }
  });

  await it("renders MotionView with spring transitions, decoupled opacity, and reduced-motion fade degradation", () => {
    const ssrHtml = DomTestController.renderSsr(
      createElement(
        MotionView,
        { scale: 0.95, opacity: 0.8, translateY: -4, testID: "motion-ssr" },
        "Hello",
      ),
    );
    assert.ok(ssrHtml.includes('data-motion-mode="spring"'));
    assert.ok(ssrHtml.includes("translate3d(0px, -4px, 0) rotate(0deg) scale(0.95)"));
    assert.ok(ssrHtml.includes("linear("));
    assert.ok(ssrHtml.includes("opacity 160ms ease-out"));

    const tree = DomTestController.renderWeb(
      createElement(
        MotionView,
        { scale: 0.9, opacity: 0.75, reducedMotion: "fade", testID: "motion-fade" },
        "Fading",
      ),
    );
    try {
      const node = tree.getByTestId("motion-fade");
      assert.equal(node.getAttribute("data-motion-mode"), "fade");
      assert.equal(node.style.transform, "translate3d(0px, 0px, 0) rotate(0deg) scale(0.9)");
      assert.equal(node.style.opacity, "0.75");
      assert.ok(node.style.transition.includes("opacity 150ms ease-out"));
      assert.equal(node.style.transition.includes("transform"), false);

      tree.rerender(
        createElement(
          MotionView,
          { scale: 0.9, opacity: 0.75, reducedMotion: "instant", testID: "motion-fade" },
          "Instant",
        ),
      );
      assert.equal(node.getAttribute("data-motion-mode"), "instant");
      assert.equal(node.style.transition, "none");
      assert.ok(node.style.transform.includes("scale(0.9)"));
    } finally {
      tree.unmount();
    }
  });

  await it("inherits MotionConfigContext defaults in MotionView and preserves transform in fade mode", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        MotionConfigContext,
        {
          value: {
            durationScale: 0.5,
            reducedMotion: "fade",
            springs: {
              micro: { stiffness: 500, damping: 35, mass: 1 },
              standard: { stiffness: 320, damping: 28, mass: 1 },
            },
          },
        },
        createElement(
          MotionView,
          { translateX: 20, opacity: 0.8, testID: "ctx-fade" },
          "From context",
        ),
        createElement(
          MotionView,
          { tier: "micro", reducedMotion: "system", translateX: 12, testID: "ctx-override" },
          "Override reducedMotion",
        ),
      ),
    );

    try {
      const ctxFade = tree.getByTestId("ctx-fade");
      assert.equal(ctxFade.getAttribute("data-motion-mode"), "fade");
      assert.equal(ctxFade.style.transform, "translate3d(20px, 0px, 0) rotate(0deg) scale(1)");
      assert.equal(ctxFade.style.transition, "opacity 75ms ease-out");

      const ctxOverride = tree.getByTestId("ctx-override");
      assert.equal(ctxOverride.getAttribute("data-motion-mode"), "spring");
      assert.equal(ctxOverride.style.transform, "translate3d(12px, 0px, 0) rotate(0deg) scale(1)");
      assert.ok(ctxOverride.style.transition.includes("linear("));
      assert.ok(ctxOverride.style.transition.includes("opacity 80ms ease-out"));
    } finally {
      tree.unmount();
    }
  });

  await it("supports rotate, scaleX, scaleY, delayMs, and initial entrance on MotionView", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        MotionView,
        { rotate: 45, scaleX: 0.5, scaleY: 1.2, delayMs: 120, testID: "motion-extended" },
        "Extended",
      ),
    );

    try {
      const node = tree.getByTestId("motion-extended");
      assert.equal(
        node.style.transform,
        "translate3d(0px, 0px, 0) rotate(45deg) scale3d(0.5, 1.2, 1)",
      );
      assert.equal(node.style.transitionDelay, "120ms");

      tree.rerender(
        createElement(
          MotionView,
          {
            rotate: 90,
            scale: 1.1,
            scaleX: 0.8,
            delayMs: 120,
            reducedMotion: "instant",
            testID: "motion-extended",
          },
          "Instant",
        ),
      );
      assert.equal(
        node.style.transform,
        `translate3d(0px, 0px, 0) rotate(90deg) scale3d(${String(1.1 * 0.8)}, 1.1, 1)`,
      );
      assert.equal(node.style.transition, "none");
      assert.equal(node.style.transitionDelay, "");

      // Without any transform props, transform is omitted
      tree.rerender(createElement(MotionView, { opacity: 1, testID: "motion-extended" }, "Plain"));
      assert.equal(node.style.transform, "");
    } finally {
      tree.unmount();
    }

    // Verify initial entrance promotion in a real browser environment
    const rafCallbacks: Array<(timestamp: number) => void> = [];
    const probeTree = DomTestController.renderWeb(createElement("div", null, "boot"));
    const originalRaf = globalThis.requestAnimationFrame;
    const originalCancelRaf = globalThis.cancelAnimationFrame;
    const originalUserAgent = navigator.userAgent;

    try {
      Object.defineProperty(navigator, "userAgent", {
        configurable: true,
        value: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/130.0.0.0 Safari/537.36",
      });
      globalThis.requestAnimationFrame = (cb: (timestamp: number) => void): number => {
        rafCallbacks.push(cb);
        return rafCallbacks.length;
      };
      globalThis.cancelAnimationFrame = (): void => undefined;

      probeTree.rerender(
        createElement(
          MotionView,
          {
            initial: { opacity: 0, translateY: 16, scale: 0.9 },
            opacity: 1,
            translateY: 0,
            scale: 1,
            testID: "motion-initial",
          },
          "Enter",
        ),
      );

      const node = probeTree.getByTestId("motion-initial");
      assert.equal(node.style.opacity, "0");
      assert.equal(node.style.transform, "translate3d(0px, 16px, 0) rotate(0deg) scale(0.9)");
      assert.equal(node.style.transition, "none");

      act(() => {
        const cb = rafCallbacks.shift();
        cb?.(16);
      });

      assert.equal(node.style.opacity, "1");
      assert.equal(node.style.transform, "translate3d(0px, 0px, 0) rotate(0deg) scale(1)");
      assert.ok(node.style.transition.includes("linear("));
    } finally {
      globalThis.requestAnimationFrame = originalRaf;
      globalThis.cancelAnimationFrame = originalCancelRaf;
      Object.defineProperty(navigator, "userAgent", {
        configurable: true,
        value: originalUserAgent,
      });
      probeTree.unmount();
    }
  });

  await it("interpolates numbers via RK4 spring in useAnimatedNumber and respects reduced motion", () => {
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

  await it("supports tier, MotionConfigContext, and onUpdate without React re-renders in useSpringValue", () => {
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

  await it("resolves spring and easing transitions in useMotionTransition", () => {
    let latest: MotionTransitionResult | undefined;

    function useTransitionHarness(): null {
      latest = useMotionTransition("micro");
      return null;
    }

    const tree = DomTestController.renderWeb(
      createElement(
        MotionConfigContext,
        { value: { profile: "snappy", durationScale: 0.85 } },
        createElement(useTransitionHarness),
      ),
    );
    try {
      assert.ok(latest !== undefined);
      assert.equal(latest.reduced, false);
      assert.ok(latest.springDurationMs > 0);
      assert.ok(latest.springEase.startsWith("linear("));
      assert.ok(latest.enterEase.startsWith("cubic-bezier("));
      assert.ok(latest.exitEase.startsWith("cubic-bezier("));
      assert.ok(latest.standardEase.startsWith("cubic-bezier("));
      assert.ok(latest.springTransition("transform")?.includes("transform ") === true);
      assert.ok(latest.colorTransition("background-color")?.includes("background-color ") === true);
      assert.equal(latest.springTransition(), undefined);

      tree.rerender(
        createElement(
          MotionConfigContext,
          { value: { reducedMotion: "instant" } },
          createElement(useTransitionHarness),
        ),
      );
      assert.equal(latest.reduced, true);
      assert.equal(latest.springDurationMs, 0);
      assert.equal(latest.springTransition("transform"), undefined);
      assert.equal(latest.colorTransition("color"), undefined);
    } finally {
      tree.unmount();
    }
  });

  await it("manages mount/exit lifecycle in usePresence with re-entry cancellation and non-browser sync", async () => {
    const capture: { value: PresenceResult | undefined } = { value: undefined };

    function usePresenceHarness(props: {
      readonly present: boolean;
      readonly forceAnimateInNonBrowser?: boolean | undefined;
      readonly exitDurationMs?: number | undefined;
      readonly reducedMotion?: boolean | undefined;
    }): null {
      capture.value = usePresence(props.present, {
        forceAnimateInNonBrowser: props.forceAnimateInNonBrowser,
        exitDurationMs: props.exitDurationMs,
        reducedMotion: props.reducedMotion,
      });
      return null;
    }

    // Non-browser synchronous unmount
    const syncTree = DomTestController.renderWeb(
      createElement(usePresenceHarness, { present: true }),
    );
    try {
      assert.ok(capture.value !== undefined);
      assert.equal(capture.value.isMounted, true);
      assert.equal(capture.value.phase, "entered");

      syncTree.rerender(createElement(usePresenceHarness, { present: false }));
      assert.equal(capture.value.isMounted, false);
      assert.equal(capture.value.phase, "exited");
    } finally {
      syncTree.unmount();
    }

    // Animated exit + mid-exit re-entry + onExitComplete
    const animTree = DomTestController.renderWeb(
      createElement(usePresenceHarness, {
        present: true,
        forceAnimateInNonBrowser: true,
        exitDurationMs: 40,
      }),
    );
    try {
      assert.equal(capture.value.isMounted, true);
      assert.equal(capture.value.phase, "entered");

      animTree.rerender(
        createElement(usePresenceHarness, {
          present: false,
          forceAnimateInNonBrowser: true,
          exitDurationMs: 40,
        }),
      );
      assert.equal(capture.value.isMounted, true);
      assert.equal(capture.value.phase, "exiting");

      // Re-entering mid-exit cancels unmount
      animTree.rerender(
        createElement(usePresenceHarness, {
          present: true,
          forceAnimateInNonBrowser: true,
          exitDurationMs: 40,
        }),
      );
      assert.equal(capture.value.isMounted, true);
      assert.equal(capture.value.phase, "entering");

      // Exit again and finish via onExitComplete
      animTree.rerender(
        createElement(usePresenceHarness, {
          present: false,
          forceAnimateInNonBrowser: true,
          exitDurationMs: 40,
        }),
      );
      assert.equal(capture.value.phase, "exiting");

      act(() => {
        capture.value?.onExitComplete();
      });
      assert.equal(capture.value.isMounted, false);
      assert.equal(capture.value.phase, "exited");

      // Timer-driven exit completion
      animTree.rerender(
        createElement(usePresenceHarness, {
          present: true,
          forceAnimateInNonBrowser: true,
          exitDurationMs: 25,
        }),
      );
      animTree.rerender(
        createElement(usePresenceHarness, {
          present: false,
          forceAnimateInNonBrowser: true,
          exitDurationMs: 25,
        }),
      );
      assert.equal(capture.value.phase, "exiting");
      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 60);
        });
      });
      assert.equal(capture.value.isMounted, false);
      assert.equal(capture.value.phase, "exited");
    } finally {
      animTree.unmount();
    }
  });

  await it("skips the re-render when useSlidingIndicator re-measures unchanged geometry", () => {
    const capture: { value: SlidingIndicatorResult | undefined } = { value: undefined };
    let childRenders = 0;

    function renderProbe(): null {
      childRenders += 1;
      return null;
    }

    function useStableIndicatorHarness(): ReturnType<typeof createElement> {
      const containerRef = useRef<HTMLDivElement | null>(null);
      const tabRef = useRef<HTMLButtonElement | null>(null);
      capture.value = useSlidingIndicator({ containerRef, activeElement: tabRef.current });
      return createElement(
        "div",
        { ref: containerRef, "data-testid": "stable-container" },
        createElement(
          "button",
          { ref: tabRef, type: "button", "data-testid": "stable-tab" },
          "Tab",
        ),
        createElement(renderProbe),
      );
    }

    const tree = DomTestController.renderWeb(createElement(useStableIndicatorHarness));
    try {
      const container = tree.getByTestId("stable-container");
      const tab = tree.getByTestId("stable-tab");
      container.getBoundingClientRect = (): DOMRect => makeRect(0, 0, 200, 40);
      tab.getBoundingClientRect = (): DOMRect => makeRect(20, 0, 60, 40);

      tree.rerender(createElement(useStableIndicatorHarness));
      act(() => {
        capture.value?.measure();
      });
      assert.deepEqual(capture.value?.rect, { x: 20, y: 0, width: 60, height: 40 });
      const measuredResult = capture.value;
      const childRendersAfterFirstMeasure = childRenders;

      // A resize/mutation callback that finds the same geometry keeps the same result object
      // and does not re-render the host's subtree
      act(() => {
        capture.value?.measure();
      });
      act(() => {
        capture.value?.measure();
      });
      assert.equal(capture.value, measuredResult);
      assert.equal(childRenders, childRendersAfterFirstMeasure);

      // A real move still updates, and animates because a previous rect exists
      tab.getBoundingClientRect = (): DOMRect => makeRect(100, 0, 60, 40);
      act(() => {
        capture.value?.measure();
      });
      assert.deepEqual(capture.value.rect, { x: 100, y: 0, width: 60, height: 40 });
      assert.notEqual(capture.value.indicatorStyle.transition, "none");
    } finally {
      tree.unmount();
    }
  });

  await it("measures active elements without initial fly-in in useSlidingIndicator", () => {
    const capture: { value: SlidingIndicatorResult | undefined } = { value: undefined };

    function useIndicatorHarness(props: {
      readonly activeIndex: number;
      readonly reducedMotion?: boolean | undefined;
    }): ReturnType<typeof createElement> {
      const containerRef = useRef<HTMLDivElement | null>(null);
      const tab0Ref = useRef<HTMLButtonElement | null>(null);
      const tab1Ref = useRef<HTMLButtonElement | null>(null);
      const activeElement = props.activeIndex === 0 ? tab0Ref.current : tab1Ref.current;

      capture.value = useSlidingIndicator({
        containerRef,
        activeElement,
        reducedMotion: props.reducedMotion,
      });

      return createElement(
        "div",
        { ref: containerRef, "data-testid": "tab-container" },
        createElement("button", { ref: tab0Ref, type: "button", "data-testid": "tab-0" }, "Tab 0"),
        createElement("button", { ref: tab1Ref, type: "button", "data-testid": "tab-1" }, "Tab 1"),
      );
    }

    const tree = DomTestController.renderWeb(
      createElement(useIndicatorHarness, { activeIndex: 0 }),
    );
    try {
      const container = tree.getByTestId("tab-container");
      const tab0 = tree.getByTestId("tab-0");
      const tab1 = tree.getByTestId("tab-1");

      container.getBoundingClientRect = (): DOMRect => makeRect(10, 20, 200, 40);
      Object.defineProperty(container, "scrollLeft", { configurable: true, value: 5 });
      tab0.getBoundingClientRect = (): DOMRect => makeRect(10, 20, 80, 40);
      tab1.getBoundingClientRect = (): DOMRect => makeRect(90, 20, 100, 40);

      // Rerender so refs are populated and measure first position
      tree.rerender(createElement(useIndicatorHarness, { activeIndex: 0 }));
      act(() => {
        capture.value?.measure();
      });

      const readTransition = (): string | undefined => capture.value?.indicatorStyle.transition;
      assert.ok(capture.value !== undefined);
      assert.equal(capture.value.ready, true);
      assert.deepEqual(capture.value.rect, { x: 5, y: 0, width: 80, height: 40 });
      assert.equal(capture.value.indicatorStyle.transform, "translate3d(5px, 0px, 0)");
      assert.equal(readTransition(), "none");

      // Second measurement activates micro-spring transition
      tree.rerender(createElement(useIndicatorHarness, { activeIndex: 1 }));
      act(() => {
        capture.value?.measure();
      });

      assert.deepEqual(capture.value.rect, { x: 85, y: 0, width: 100, height: 40 });
      assert.equal(capture.value.indicatorStyle.transform, "translate3d(85px, 0px, 0)");
      assert.ok(readTransition()?.includes("--vx-motion-spring-micro-duration") === true);

      // Reduced motion disables transition
      tree.rerender(createElement(useIndicatorHarness, { activeIndex: 1, reducedMotion: true }));
      assert.equal(readTransition(), "none");
    } finally {
      tree.unmount();
    }
  });

  await it("handles SSR, sync collapse, and double-rAF animated expand in useCollapsible", async () => {
    const ssrHtml = DomTestController.renderSsr(
      createElement(() => {
        const result = useCollapsible({ open: true });
        return createElement("div", {
          "data-expanded": String(result.isExpanded),
          "data-rows": String(result.containerStyle.gridTemplateRows),
        });
      }),
    );
    assert.ok(ssrHtml.includes('data-expanded="true"'));
    assert.ok(ssrHtml.includes('data-rows="1fr"'));

    const capture: { value: CollapsibleResult | undefined } = { value: undefined };

    function useCollapsibleHarness(props: {
      readonly open: boolean;
      readonly keepMounted?: boolean | undefined;
      readonly durationMs?: number | undefined;
      readonly forceAnimateInNonBrowser?: boolean | undefined;
    }): null {
      capture.value = useCollapsible(props);
      return null;
    }

    // Non-browser synchronous behavior
    const syncTree = DomTestController.renderWeb(
      createElement(useCollapsibleHarness, { open: false }),
    );
    try {
      assert.ok(capture.value !== undefined);
      assert.equal(capture.value.isMounted, false);
      assert.equal(capture.value.isExpanded, false);

      syncTree.rerender(createElement(useCollapsibleHarness, { open: true }));
      assert.equal(capture.value.isMounted, true);
      assert.equal(capture.value.isExpanded, true);
      assert.equal(capture.value.containerStyle.gridTemplateRows, "1fr");

      syncTree.rerender(createElement(useCollapsibleHarness, { open: false, keepMounted: true }));
      assert.equal(capture.value.isMounted, true);
      assert.equal(capture.value.isExpanded, false);
      assert.equal(capture.value.containerStyle.gridTemplateRows, "0fr");
    } finally {
      syncTree.unmount();
    }

    // Animated double-rAF expand & timed collapse
    const rafCallbacks: Array<(timestamp: number) => void> = [];
    const animTree = DomTestController.renderWeb(
      createElement(useCollapsibleHarness, {
        open: false,
        durationMs: 30,
        forceAnimateInNonBrowser: true,
      }),
    );
    const originalRaf = globalThis.requestAnimationFrame;
    const originalCancelRaf = globalThis.cancelAnimationFrame;

    try {
      globalThis.requestAnimationFrame = (cb: (timestamp: number) => void): number => {
        rafCallbacks.push(cb);
        return rafCallbacks.length;
      };
      globalThis.cancelAnimationFrame = (): void => undefined;

      animTree.rerender(
        createElement(useCollapsibleHarness, {
          open: true,
          durationMs: 30,
          forceAnimateInNonBrowser: true,
        }),
      );
      // Mounted at 0fr before double-rAF completes
      assert.equal(capture.value.isMounted, true);
      assert.equal(capture.value.isExpanded, false);
      assert.equal(capture.value.containerStyle.gridTemplateRows, "0fr");
      assert.equal(rafCallbacks.length, 1);

      act(() => {
        const raf1 = rafCallbacks.shift();
        raf1?.(16);
      });
      assert.equal(capture.value.isExpanded, false);
      assert.equal(rafCallbacks.length, 1);

      act(() => {
        const raf2 = rafCallbacks.shift();
        raf2?.(32);
      });
      assert.equal(capture.value.isExpanded, true);
      assert.equal(capture.value.containerStyle.gridTemplateRows, "1fr");

      // Closing stays mounted until durationMs elapses
      animTree.rerender(
        createElement(useCollapsibleHarness, {
          open: false,
          durationMs: 30,
          forceAnimateInNonBrowser: true,
        }),
      );
      assert.equal(capture.value.isMounted, true);
      assert.equal(capture.value.isExpanded, false);
      assert.equal(capture.value.containerStyle.gridTemplateRows, "0fr");
      // ...and stays visible and unclamped meanwhile, so the collapse transition can be seen
      assert.equal(capture.value.containerStyle.opacity, 0);
      assert.equal(capture.value.containerStyle.visibility, undefined);
      assert.equal(capture.value.innerStyle.maxHeight, undefined);

      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 65);
        });
      });
      assert.equal(capture.value.isMounted, false);
      assert.equal(capture.value.containerStyle.visibility, "hidden");
      assert.equal(capture.value.innerStyle.maxHeight, 0);
    } finally {
      globalThis.requestAnimationFrame = originalRaf;
      globalThis.cancelAnimationFrame = originalCancelRaf;
      animTree.unmount();
    }
  });

  await it("tracks drag velocity and settles via RK4 spring in useDragSpring", () => {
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

  await it("avoids stale state lockout when immediate/disabled flips from true back to false", () => {
    const numCapture = { value: -1 };
    const springCapture: { value: SpringValueResult | undefined } = { value: undefined };

    function useToggleHarness(props: {
      readonly target: number;
      readonly immediate: boolean;
    }): null {
      numCapture.value = useAnimatedNumber(props.target, { disabled: props.immediate });
      springCapture.value = useSpringValue({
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

      // Update target while instant/disabled
      tree.rerender(createElement(useToggleHarness, { target: 250, immediate: true }));
      assert.ok(springCapture.value !== undefined);
      assert.equal(numCapture.value, 250);
      assert.equal(springCapture.value.value, 250);
      assert.equal(springCapture.value.settled, true);

      // Flip disabled/immediate back to false with same target -> must NOT revert to 0
      tree.rerender(createElement(useToggleHarness, { target: 250, immediate: false }));
      assert.equal(numCapture.value, 250);
      assert.equal(springCapture.value.value, 250);
      assert.equal(springCapture.value.settled, true);
    } finally {
      globalThis.requestAnimationFrame = originalRaf;
      globalThis.cancelAnimationFrame = originalCancelRaf;
      tree.unmount();
    }
  });

  await it("applies visibility hidden and maxHeight 0 on collapsed keepMounted useCollapsible panels", () => {
    const capture: { value: CollapsibleResult | undefined } = { value: undefined };

    function useCollapsibleHarness(props: { readonly open: boolean }): null {
      capture.value = useCollapsible({ open: props.open, keepMounted: true });
      return null;
    }

    const tree = DomTestController.renderWeb(createElement(useCollapsibleHarness, { open: false }));
    try {
      assert.ok(capture.value !== undefined);
      assert.equal(capture.value.isMounted, true);
      assert.equal(capture.value.isExpanded, false);
      assert.equal(capture.value.containerStyle.visibility, "hidden");
      assert.equal(capture.value.innerStyle.maxHeight, 0);

      tree.rerender(createElement(useCollapsibleHarness, { open: true }));
      assert.equal(capture.value.isExpanded, true);
      assert.equal(capture.value.containerStyle.visibility, undefined);
      assert.equal(capture.value.innerStyle.maxHeight, undefined);
    } finally {
      tree.unmount();
    }
  });

  await it("respects MotionConfigContext.systemReducedMotion across hooks", () => {
    let transitionResult: MotionTransitionResult | undefined;
    let presenceResult: PresenceResult | undefined;
    const numberCapture = { value: -1 };

    function useReducedHarness(props: {
      readonly present: boolean;
      readonly target: number;
    }): null {
      transitionResult = useMotionTransition("standard");
      presenceResult = usePresence(props.present, {
        forceAnimateInNonBrowser: true,
        exitDurationMs: 100,
      });
      numberCapture.value = useAnimatedNumber(props.target);
      return null;
    }

    const rafCallbacks: Array<(timestamp: number) => void> = [];
    const tree = DomTestController.renderWeb(
      createElement(
        MotionConfigContext,
        { value: { systemReducedMotion: true } },
        createElement(useReducedHarness, { present: true, target: 0 }),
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

      assert.ok(transitionResult !== undefined);
      assert.equal(transitionResult.reduced, true);
      assert.equal(transitionResult.springEase, "ease-out");

      tree.rerender(
        createElement(
          MotionConfigContext,
          { value: { systemReducedMotion: true } },
          createElement(useReducedHarness, { present: false, target: 100 }),
        ),
      );

      // Presence exits synchronously without animating when systemReducedMotion is true
      assert.ok(presenceResult !== undefined);
      assert.equal(presenceResult.isMounted, false);
      assert.equal(presenceResult.phase, "exited");

      // Animated number jumps immediately to 100 without scheduling rAF
      assert.equal(numberCapture.value, 100);
      assert.equal(rafCallbacks.length, 0);
    } finally {
      globalThis.requestAnimationFrame = originalRaf;
      globalThis.cancelAnimationFrame = originalCancelRaf;
      tree.unmount();
    }
  });

  await it("supports expanded haptic events and throttles continuous selection and dragMove events", () => {
    const calls: Array<number | readonly number[]> = [];
    const originalVibrate = navigator.vibrate;
    const originalNow = Date.now;
    let fakeNow = 1000;
    let haptics: HapticsController | undefined;

    function useHapticsHarness(): null {
      haptics = useHaptics({ intensity: "standard", minIntervalMs: 40 });
      return null;
    }

    const tree = DomTestController.renderWeb(createElement(useHapticsHarness));
    try {
      Date.now = (): number => fakeNow;
      Object.defineProperty(navigator, "vibrate", {
        configurable: true,
        value: (pattern: number | readonly number[]): boolean => {
          calls.push(pattern);
          return true;
        },
      });

      assert.ok(haptics !== undefined);
      haptics.trigger("impactHeavy");
      haptics.trigger("dragStart");
      haptics.trigger("snap");
      haptics.trigger("boundary");
      assert.equal(calls.length, 4);

      // Continuous events are throttled within minIntervalMs
      haptics.trigger("dragMove");
      fakeNow += 10;
      haptics.trigger("dragMove");
      haptics.trigger("selection");
      assert.equal(calls.length, 5);

      // Discrete events bypass the continuous throttle
      haptics.trigger("snap");
      assert.equal(calls.length, 6);

      // Once minIntervalMs elapses, continuous events fire again
      fakeNow += 40;
      haptics.trigger("selection");
      assert.equal(calls.length, 7);
    } finally {
      Date.now = originalNow;
      Object.defineProperty(navigator, "vibrate", { configurable: true, value: originalVibrate });
      tree.unmount();
    }
  });

  await it("synthesizes gated tactile audio only for active profile and handles absence safely", () => {
    let disabledAudio: TactileAudioController | undefined;
    let scalarDisabledAudio: TactileAudioController | undefined;
    let activeAudio: TactileAudioController | undefined;

    function useAudioHarness(): null {
      disabledAudio = useTactileAudio({ profile: "none" });
      scalarDisabledAudio = useTactileAudio("none");
      activeAudio = useTactileAudio({ profile: "tactile", minIntervalMs: 32 });
      return null;
    }

    let oscillatorStarts = 0;
    const originalAudioContext = globalThis.AudioContext;
    const originalNow = Date.now;
    let fakeNow = 2000;

    class MockAudioContext {
      readonly currentTime = 0;
      readonly state = "running";
      readonly destination = {};

      createOscillator(): {
        type: string;
        frequency: { setValueAtTime: () => void };
        connect: () => void;
        start: () => void;
        stop: () => void;
      } {
        return {
          type: "sine",
          frequency: { setValueAtTime: (): void => undefined },
          connect: (): void => undefined,
          start: (): void => {
            oscillatorStarts += 1;
          },
          stop: (): void => undefined,
        };
      }

      createBiquadFilter(): {
        type: string;
        frequency: { setValueAtTime: () => void };
        Q: { setValueAtTime: () => void };
        connect: () => void;
      } {
        return {
          type: "lowpass",
          frequency: { setValueAtTime: (): void => undefined },
          Q: { setValueAtTime: (): void => undefined },
          connect: (): void => undefined,
        };
      }

      createGain(): {
        gain: { setValueAtTime: () => void; exponentialRampToValueAtTime: () => void };
        connect: () => void;
      } {
        return {
          gain: {
            setValueAtTime: (): void => undefined,
            exponentialRampToValueAtTime: (): void => undefined,
          },
          connect: (): void => undefined,
        };
      }

      async resume(): Promise<void> {
        await Promise.resolve();
      }

      async close(): Promise<void> {
        await Promise.resolve();
      }
    }

    const tree = DomTestController.renderWeb(createElement(useAudioHarness));
    try {
      Date.now = (): number => fakeNow;
      Object.defineProperty(globalThis, "AudioContext", {
        configurable: true,
        value: MockAudioContext,
      });

      assert.ok(disabledAudio !== undefined);
      assert.ok(scalarDisabledAudio !== undefined);
      assert.ok(activeAudio !== undefined);

      disabledAudio.play("snap");
      scalarDisabledAudio.play("snap");
      assert.equal(oscillatorStarts, 0);

      activeAudio.play("selection");
      assert.equal(oscillatorStarts, 1);

      // Throttled within minIntervalMs
      fakeNow += 10;
      activeAudio.play("dragMove");
      assert.equal(oscillatorStarts, 1);

      // Discrete event plays immediately
      activeAudio.play("snap");
      assert.equal(oscillatorStarts, 2);

      // After interval elapses, continuous plays again
      fakeNow += 40;
      activeAudio.play("selection");
      assert.equal(oscillatorStarts, 3);
    } finally {
      Date.now = originalNow;
      Object.defineProperty(globalThis, "AudioContext", {
        configurable: true,
        value: originalAudioContext,
      });
      tree.unmount();
    }
  });

  await it("keeps heavily damped or stiff springs stable on long frames and settles non-finite configs", () => {
    // Over-damped (critical damping for k=500 is ~44.7): one 64ms RK4 step is past the solver's
    // stability limit, so sustained long frames used to grow the value without bound
    const overDamped: SpringConfig = { stiffness: 500, damping: 60, mass: 1 };
    let state: SpringState = { value: 0, velocity: 0, settled: false };
    let peak = 0;
    for (let frame = 0; frame < 400 && !state.settled; frame += 1) {
      state = SpringSolverController.solveSpringStep(state, 1, overDamped, 0.064);
      assert.ok(Number.isFinite(state.value));
      peak = Math.max(peak, Math.abs(state.value));
    }
    assert.equal(state.settled, true);
    assert.equal(state.value, 1);
    assert.ok(peak <= 1.01, `over-damped spring must not overshoot, peaked at ${String(peak)}`);

    // The built-in "instant" profile spring (1000/100/0.5) diverged even at 60fps
    const instantSpring: SpringConfig = { stiffness: 1000, damping: 100, mass: 0.5 };
    let instantState: SpringState = { value: 0, velocity: 0, settled: false };
    for (let frame = 0; frame < 400 && !instantState.settled; frame += 1) {
      instantState = SpringSolverController.solveSpringStep(instantState, 1, instantSpring, 1 / 60);
      assert.ok(Math.abs(instantState.value) <= 1.01);
    }
    assert.equal(instantState.settled, true);

    // Typical frames of the default springs still take exactly one RK4 step (unchanged values)
    const single = SpringSolverController.solveSpringStep(
      { value: 0, velocity: 0, settled: false },
      1,
      STANDARD_SPRING,
      1 / 120,
    );
    assert.ok(single.value > 0 && single.value < 0.02);

    // A non-finite config lands on the target instead of never settling
    assert.deepEqual(
      SpringSolverController.solveSpringStep(
        { value: 0, velocity: 0, settled: false },
        1,
        { stiffness: Number.NaN, damping: 10, mass: 1 },
        1 / 60,
      ),
      { value: 1, velocity: 0, settled: true },
    );
  });

  await it("plays every tactile-audio hook instance through one shared AudioContext that survives unmount", () => {
    let constructed = 0;
    let closed = 0;
    let oscillatorStarts = 0;
    const originalAudioContext = globalThis.AudioContext;

    class CountingAudioContext {
      readonly currentTime = 0;
      readonly state = "running";
      readonly destination = {};

      constructor() {
        constructed += 1;
      }

      createOscillator(): {
        type: string;
        frequency: { setValueAtTime: () => void };
        connect: () => void;
        start: () => void;
        stop: () => void;
      } {
        return {
          type: "sine",
          frequency: { setValueAtTime: (): void => undefined },
          connect: (): void => undefined,
          start: (): void => {
            oscillatorStarts += 1;
          },
          stop: (): void => undefined,
        };
      }

      createBiquadFilter(): {
        type: string;
        frequency: { setValueAtTime: () => void };
        Q: { setValueAtTime: () => void };
        connect: () => void;
      } {
        return {
          type: "lowpass",
          frequency: { setValueAtTime: (): void => undefined },
          Q: { setValueAtTime: (): void => undefined },
          connect: (): void => undefined,
        };
      }

      createGain(): {
        gain: { setValueAtTime: () => void; exponentialRampToValueAtTime: () => void };
        connect: () => void;
      } {
        return {
          gain: {
            setValueAtTime: (): void => undefined,
            exponentialRampToValueAtTime: (): void => undefined,
          },
          connect: (): void => undefined,
        };
      }

      async resume(): Promise<void> {
        await Promise.resolve();
      }

      async close(): Promise<void> {
        closed += 1;
        await Promise.resolve();
      }
    }

    const controlCount = 8;
    const controllers: TactileAudioController[] = [];

    function useAudioControlHarness(props: { readonly index: number }): null {
      controllers[props.index] = useTactileAudio("tactile");
      return null;
    }

    Object.defineProperty(globalThis, "AudioContext", {
      configurable: true,
      value: CountingAudioContext,
    });

    try {
      // More controls than Chrome's live-context cap (about six)
      const tree = DomTestController.renderWeb(
        createElement(
          "div",
          null,
          Array.from({ length: controlCount }, (_unused, index) =>
            createElement(useAudioControlHarness, { key: index, index }),
          ),
        ),
      );
      assert.equal(controllers.length, controlCount);

      for (const controller of controllers) {
        controller.play("snap");
      }
      assert.equal(oscillatorStarts, controlCount);
      assert.equal(constructed, 1);

      const shared = AudioContextController.getSharedAudioContext();
      assert.ok(shared instanceof CountingAudioContext);
      assert.equal(AudioContextController.getSharedAudioContext(), shared);
      assert.equal(constructed, 1);

      // Unmounting the controls must not close the context other callers still play through
      tree.unmount();
      assert.equal(closed, 0);

      const remounted = DomTestController.renderWeb(
        createElement(useAudioControlHarness, { index: 0 }),
      );
      controllers[0]?.play("snap");
      assert.equal(oscillatorStarts, controlCount + 1);
      assert.equal(constructed, 1);
      remounted.unmount();
      assert.equal(closed, 0);
    } finally {
      Object.defineProperty(globalThis, "AudioContext", {
        configurable: true,
        value: originalAudioContext,
      });
    }

    // Without Web Audio there is no shared context, and asking for one does not throw
    if (typeof globalThis.AudioContext !== "function") {
      assert.equal(AudioContextController.getSharedAudioContext(), null);
    }
  });
});
