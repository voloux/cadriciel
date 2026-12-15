import { solveSpringStep } from "./solve-spring-step.js";

import type { SpringConfig } from "../types/spring-config.js";
import type { SpringState } from "../types/spring-state.js";

const STEP_SECONDS = 1 / 120;
const DEFAULT_MAX_DURATION_MS = 5000;

export function computeSpringDuration(
  config: SpringConfig,
  initialVelocity = 0,
  maxDurationMs: number = DEFAULT_MAX_DURATION_MS,
): number {
  const clampedMaxMs = Math.max(0, maxDurationMs);
  if (clampedMaxMs === 0) {
    return 0;
  }

  let state: SpringState = { value: 0, velocity: initialVelocity, settled: false };
  let elapsedMs = 0;

  while (!state.settled && elapsedMs < clampedMaxMs) {
    state = solveSpringStep(state, 1, config, STEP_SECONDS);
    elapsedMs += STEP_SECONDS * 1000;
  }

  return Math.round(Math.min(elapsedMs, clampedMaxMs));
}
