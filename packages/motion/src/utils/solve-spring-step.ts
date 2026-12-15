import type { SpringConfig } from "../types/spring-config.js";
import type { SpringState } from "../types/spring-state.js";

const MAX_STEP_SECONDS = 0.064;
const MIN_MASS = 0.001;
const DEFAULT_REST_DELTA = 0.001;
const DEFAULT_REST_SPEED = 0.001;

function computeAcceleration(
  position: number,
  velocity: number,
  target: number,
  stiffness: number,
  damping: number,
  mass: number,
): number {
  const displacement = position - target;
  return (-stiffness * displacement - damping * velocity) / mass;
}

export function solveSpringStep(
  state: SpringState,
  target: number,
  config: SpringConfig,
  deltaSeconds: number,
): SpringState {
  if (deltaSeconds <= 0) {
    return state;
  }

  const dt = Math.min(deltaSeconds, MAX_STEP_SECONDS);
  const mass = Math.max(config.mass, MIN_MASS);
  const { stiffness, damping } = config;
  const restDelta = config.restDelta ?? DEFAULT_REST_DELTA;
  const restSpeed = config.restSpeed ?? DEFAULT_REST_SPEED;

  const x = state.value;
  const v = state.velocity;

  const k1x = v;
  const k1v = computeAcceleration(x, v, target, stiffness, damping, mass);

  const x2 = x + 0.5 * dt * k1x;
  const v2 = v + 0.5 * dt * k1v;
  const k2x = v2;
  const k2v = computeAcceleration(x2, v2, target, stiffness, damping, mass);

  const x3 = x + 0.5 * dt * k2x;
  const v3 = v + 0.5 * dt * k2v;
  const k3x = v3;
  const k3v = computeAcceleration(x3, v3, target, stiffness, damping, mass);

  const x4 = x + dt * k3x;
  const v4 = v + dt * k3v;
  const k4x = v4;
  const k4v = computeAcceleration(x4, v4, target, stiffness, damping, mass);

  const nextValue = x + (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
  const nextVelocity = v + (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);

  const isSettled =
    Math.abs(target - nextValue) <= restDelta && Math.abs(nextVelocity) <= restSpeed;

  if (isSettled) {
    return { value: target, velocity: 0, settled: true };
  }

  return { value: nextValue, velocity: nextVelocity, settled: false };
}
