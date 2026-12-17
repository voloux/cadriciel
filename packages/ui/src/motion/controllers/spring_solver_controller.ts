import { BaseController } from "../../core/mvc/index.js";
import { SpringPhysicsModel } from "../models/spring_physics_model.js";

import type { SpringConfig } from "../types/spring_config.js";
import type { SpringKeyframes } from "../types/spring_keyframes.js";
import type { SpringState } from "../types/spring_state.js";

export class SpringSolverController extends BaseController<SpringState, SpringPhysicsModel> {
  constructor(model: SpringPhysicsModel = new SpringPhysicsModel()) {
    super(model);
  }

  static subscribeRafNoop(): () => void {
    return (): void => undefined;
  }

  static getHasRafClientSnapshot(): boolean {
    return typeof globalThis.requestAnimationFrame === "function";
  }

  static getHasRafServerSnapshot(): boolean {
    return false;
  }

  static solveSpringStep(
    state: SpringState,
    target: number,
    config: SpringConfig,
    deltaSeconds: number,
  ): SpringState {
    return SpringPhysicsModel.integrate(state, target, config, deltaSeconds);
  }

  static computeSpringDuration(
    config: SpringConfig,
    initialVelocity = 0,
    maxDurationMs: number = SpringPhysicsModel.DEFAULT_MAX_DURATION_MS,
  ): number {
    const clampedMaxMs = Math.max(0, maxDurationMs);
    if (clampedMaxMs === 0) {
      return 0;
    }

    let state: SpringState = { value: 0, velocity: initialVelocity, settled: false };
    let elapsedMs = 0;

    while (!state.settled && elapsedMs < clampedMaxMs) {
      state = SpringPhysicsModel.integrate(state, 1, config, SpringPhysicsModel.STEP_SECONDS);
      elapsedMs += SpringPhysicsModel.STEP_SECONDS * 1000;
    }

    return Math.round(Math.min(elapsedMs, clampedMaxMs));
  }

  static computeSpringKeyframes(
    config: SpringConfig,
    sampleCount: number = SpringPhysicsModel.DEFAULT_SAMPLE_COUNT,
    initialVelocity = 0,
  ): SpringKeyframes {
    const clampedSamples = Math.max(2, Math.round(sampleCount));
    const rawValues: number[] = [0];

    let state: SpringState = { value: 0, velocity: initialVelocity, settled: false };
    let elapsedMs = 0;

    while (!state.settled && elapsedMs < SpringPhysicsModel.DEFAULT_MAX_DURATION_MS) {
      state = SpringPhysicsModel.integrate(state, 1, config, SpringPhysicsModel.STEP_SECONDS);
      elapsedMs += SpringPhysicsModel.STEP_SECONDS * 1000;
      rawValues.push(state.value);
    }

    if (rawValues.at(-1) !== 1) {
      rawValues.push(1);
    }

    const keyframes: number[] = [];
    const lastIndex = rawValues.length - 1;

    for (let index = 0; index < clampedSamples; index += 1) {
      const progress = index / (clampedSamples - 1);
      const exactPosition = progress * lastIndex;
      const lowerIndex = Math.floor(exactPosition);
      const upperIndex = Math.min(lastIndex, Math.ceil(exactPosition));
      const fraction = exactPosition - lowerIndex;
      const lowerValue = rawValues[lowerIndex] ?? 0;
      const upperValue = rawValues[upperIndex] ?? 1;
      const interpolated = lowerValue + (upperValue - lowerValue) * fraction;
      keyframes.push(SpringSolverController.#roundValue(interpolated));
    }

    keyframes[0] = 0;
    keyframes[keyframes.length - 1] = 1;

    const durationMs = Math.round(Math.min(elapsedMs, SpringPhysicsModel.DEFAULT_MAX_DURATION_MS));
    const cssLinear = `linear(${keyframes.join(", ")})`;

    return { keyframes, durationMs, cssLinear };
  }

  static #roundValue(value: number): number {
    return (
      Math.round(value * SpringPhysicsModel.PRECISION_SCALE) / SpringPhysicsModel.PRECISION_SCALE
    );
  }

  solveSpringStep(
    state: SpringState,
    target: number,
    config: SpringConfig,
    deltaSeconds: number,
  ): SpringState {
    return SpringSolverController.solveSpringStep(state, target, config, deltaSeconds);
  }

  computeSpringDuration(
    config: SpringConfig,
    initialVelocity = 0,
    maxDurationMs: number = SpringPhysicsModel.DEFAULT_MAX_DURATION_MS,
  ): number {
    return SpringSolverController.computeSpringDuration(config, initialVelocity, maxDurationMs);
  }

  computeSpringKeyframes(
    config: SpringConfig,
    sampleCount: number = SpringPhysicsModel.DEFAULT_SAMPLE_COUNT,
    initialVelocity = 0,
  ): SpringKeyframes {
    return SpringSolverController.computeSpringKeyframes(config, sampleCount, initialVelocity);
  }

  stepModel(deltaSeconds: number): SpringState {
    return this.model.step(deltaSeconds);
  }

  setTarget(target: number): void {
    this.model.setTarget(target);
  }

  jump(value: number): void {
    this.model.jump(value);
  }
}
