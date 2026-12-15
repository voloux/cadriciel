import { solveSpringStep } from "./solve-spring-step.js";

import type { SpringConfig } from "../types/spring-config.js";
import type { SpringKeyframes } from "../types/spring-keyframes.js";
import type { SpringState } from "../types/spring-state.js";

const STEP_SECONDS = 1 / 120;
const MAX_DURATION_MS = 5000;
const DEFAULT_SAMPLE_COUNT = 24;
const PRECISION_SCALE = 10_000;

function roundValue(value: number): number {
  return Math.round(value * PRECISION_SCALE) / PRECISION_SCALE;
}

export function computeSpringKeyframes(
  config: SpringConfig,
  sampleCount: number = DEFAULT_SAMPLE_COUNT,
  initialVelocity = 0,
): SpringKeyframes {
  const clampedSamples = Math.max(2, Math.round(sampleCount));
  const rawValues: number[] = [0];

  let state: SpringState = { value: 0, velocity: initialVelocity, settled: false };
  let elapsedMs = 0;

  while (!state.settled && elapsedMs < MAX_DURATION_MS) {
    state = solveSpringStep(state, 1, config, STEP_SECONDS);
    elapsedMs += STEP_SECONDS * 1000;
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
    keyframes.push(roundValue(interpolated));
  }

  keyframes[0] = 0;
  keyframes[keyframes.length - 1] = 1;

  const durationMs = Math.round(Math.min(elapsedMs, MAX_DURATION_MS));
  const cssLinear = `linear(${keyframes.join(", ")})`;

  return { keyframes, durationMs, cssLinear };
}
