import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { AudioContextController as ElectronAudioContextController } from "../../../dist/motion/controllers/audio_context_controller.electron.js";
import { AudioContextController as NativeAudioContextController } from "../../../dist/motion/controllers/audio_context_controller.native.js";
import * as electronMotionExports from "../../../dist/motion/index.electron.js";
import * as webMotionExports from "../../../dist/motion/index.web.js";
import {
  AudioContextController,
  HapticsController,
  MotionTimingController,
  SpringPhysicsModel,
  SpringSolverController,
  TactileAudioController,
} from "../../../dist/motion/index.web.js";

import type { HapticEvent, SpringConfig, SpringState } from "../../../dist/motion/index.web.js";

const STANDARD_SPRING: SpringConfig = { stiffness: 320, damping: 28, mass: 1 };
const PLAYFUL_SPRING: SpringConfig = { stiffness: 290, damping: 14, mass: 1 };

await describe("@voloux/ui/motion controllers and models", async () => {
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
    assert.equal(SpringSolverController.computeSpringDuration(STANDARD_SPRING, 0, 0), 0);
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

    // Zero or negative deltaSeconds leaves state unchanged
    const frozenState: SpringState = { value: 0.25, velocity: 2, settled: false };
    assert.equal(
      SpringSolverController.solveSpringStep(frozenState, 1, STANDARD_SPRING, 0),
      frozenState,
    );
  });

  await it("manages stateful spring stepping, targeting, and jumping in SpringPhysicsModel and SpringSolverController", () => {
    const model = new SpringPhysicsModel(STANDARD_SPRING, { value: 0, velocity: 0, settled: true });
    const controller = new SpringSolverController(model);

    assert.deepEqual(model.getConfig(), STANDARD_SPRING);
    assert.equal(model.getTarget(), 0);

    model.setConfig(PLAYFUL_SPRING);
    assert.deepEqual(model.getConfig(), PLAYFUL_SPRING);

    controller.setTarget(10);
    assert.equal(model.getTarget(), 10);
    assert.equal(model.getState().settled, false);

    const stepped = controller.stepModel(1 / 60);
    assert.ok(stepped.value > 0);
    assert.ok(stepped.velocity > 0);

    controller.jump(42);
    assert.equal(model.getTarget(), 42);
    assert.deepEqual(model.getState(), { value: 42, velocity: 0, settled: true });

    assert.equal(SpringSolverController.getHasRafServerSnapshot(), false);
    assert.equal(typeof SpringSolverController.subscribeRafNoop(), "function");
    assert.ok(controller.computeSpringDuration(STANDARD_SPRING) > 0);
    assert.equal(controller.computeSpringKeyframes(STANDARD_SPRING, 10).keyframes.length, 10);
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
    assert.equal(MotionTimingController.getSupportsCssMotionServerSnapshot(), false);
    assert.equal(MotionTimingController.getReducedMotionServerSnapshot(), false);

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
      assert.equal(new MotionTimingController().supportsCssMotion(), true);
    } finally {
      Object.defineProperty(navigator, "userAgent", {
        configurable: true,
        value: originalUserAgent,
      });
      tree.unmount();
    }
  });

  await it("scales haptic patterns, filters continuous events, and syncs custom handlers in HapticsController", () => {
    assert.equal(HapticsController.isContinuousEvent("selection"), true);
    assert.equal(HapticsController.isContinuousEvent("dragMove"), true);
    assert.equal(HapticsController.isContinuousEvent("snap"), false);

    assert.deepEqual(HapticsController.scalePattern([10, 20], "subtle"), [6, 12]);
    assert.deepEqual(HapticsController.scalePattern([10, 20], "standard"), [10, 20]);
    assert.deepEqual(HapticsController.scalePattern([10, 20], "crisp"), [14, 27]);

    const triggered: Array<{ readonly event: HapticEvent; readonly pattern: readonly number[] }> =
      [];
    let cancelCount = 0;
    let allowed = false;

    const controller = new HapticsController(
      { intensity: "standard", minIntervalMs: 0 },
      {
        canTrigger: () => allowed,
        onTrigger: (event, scaledPattern) => {
          triggered.push({ event, pattern: scaledPattern });
        },
        onCancel: () => {
          cancelCount += 1;
        },
      },
    );

    controller.trigger("snap");
    assert.equal(triggered.length, 0);

    allowed = true;
    controller.trigger("snap");
    assert.equal(triggered.length, 1);
    assert.deepEqual(triggered[0], { event: "snap", pattern: [10, 14, 10] });

    controller.sync("none");
    controller.trigger("impactLight");
    assert.equal(triggered.length, 1);

    controller.cancel();
    assert.equal(cancelCount, 1);
  });

  await it("gates TactileAudioController playback on profile, user activation, and context availability", () => {
    assert.equal(TactileAudioController.isContinuousEvent("selection"), true);
    assert.equal(TactileAudioController.isContinuousEvent("dragMove"), true);
    assert.equal(TactileAudioController.isContinuousEvent("boundary"), false);

    let contextLookups = 0;
    const controller = new TactileAudioController("none", () => {
      contextLookups += 1;
      return null;
    });

    controller.play("snap");
    assert.equal(contextLookups, 0);

    const originalAudioContext = globalThis.AudioContext;
    const tree = DomTestController.renderWeb(createElement("div", null, "audio-probe"));
    const originalActivation = Reflect.get(navigator, "userActivation");
    try {
      Object.defineProperty(navigator, "userActivation", {
        configurable: true,
        value: { hasBeenActive: false },
      });
      assert.equal(TactileAudioController.hasUserActivation(), false);

      controller.sync({ profile: "subtle", minIntervalMs: 0 }, () => {
        contextLookups += 1;
        return null;
      });
      controller.play("snap");
      assert.equal(contextLookups, 0);

      Object.defineProperty(navigator, "userActivation", {
        configurable: true,
        value: { hasBeenActive: true },
      });
      assert.equal(TactileAudioController.hasUserActivation(), true);

      Object.defineProperty(globalThis, "AudioContext", {
        configurable: true,
        value: class StubAudioContext {},
      });
      controller.play("snap");
      assert.equal(contextLookups, 1);
    } finally {
      Object.defineProperty(navigator, "userActivation", {
        configurable: true,
        value: originalActivation,
      });
      Object.defineProperty(globalThis, "AudioContext", {
        configurable: true,
        value: originalAudioContext,
      });
      tree.unmount();
    }
  });

  await it("exposes consistent platform exports across web, electron, and native AudioContextController", () => {
    const webKeys = Object.keys(webMotionExports).toSorted();
    const electronKeys = Object.keys(electronMotionExports).toSorted();
    assert.deepEqual(electronKeys, webKeys);

    assert.equal(NativeAudioContextController.getSharedAudioContext(), null);
    assert.equal(new NativeAudioContextController().getSharedAudioContext(), null);
    assert.equal(
      ElectronAudioContextController.getSharedAudioContext(),
      AudioContextController.getSharedAudioContext(),
    );
  });
});
