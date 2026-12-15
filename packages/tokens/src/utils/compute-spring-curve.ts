import type { SpringCurveResult } from "../types/spring-curve-result.js";

const STEP_SECONDS = 1 / 120;
const MAX_DURATION_MS = 5000;
const SAMPLE_COUNT = 24;
const PRECISION_SCALE = 10_000;
const MIN_MASS = 0.001;
const REST_DELTA = 0.001;
const REST_SPEED = 0.001;
const MAX_CACHE_SIZE = 256;

const CURVE_CACHE = new Map<string, SpringCurveResult>();

function computeAcceleration(
  position: number,
  velocity: number,
  stiffness: number,
  damping: number,
  mass: number,
): number {
  const displacement = position - 1;
  return (-stiffness * displacement - damping * velocity) / mass;
}

function roundValue(value: number): number {
  return Math.round(value * PRECISION_SCALE) / PRECISION_SCALE;
}

export function computeSpringCurve(
  spring: { readonly stiffness: number; readonly damping: number; readonly mass: number },
  durationScale = 1,
): SpringCurveResult {
  const scale = durationScale;
  if (scale <= 0 || spring.stiffness <= 0) {
    return { durationMs: 0, cssLinear: "linear" };
  }

  const cacheKey = `${spring.stiffness}:${spring.damping}:${spring.mass}:${scale}`;
  const cached = CURVE_CACHE.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  const mass = Math.max(spring.mass, MIN_MASS);
  const { stiffness, damping } = spring;
  const rawValues: number[] = [0];

  let value = 0;
  let velocity = 0;
  let settled = false;
  let elapsedMs = 0;

  while (!settled && elapsedMs < MAX_DURATION_MS) {
    const dt = STEP_SECONDS;

    const k1x = velocity;
    const k1v = computeAcceleration(value, velocity, stiffness, damping, mass);

    const x2 = value + 0.5 * dt * k1x;
    const v2 = velocity + 0.5 * dt * k1v;
    const k2x = v2;
    const k2v = computeAcceleration(x2, v2, stiffness, damping, mass);

    const x3 = value + 0.5 * dt * k2x;
    const v3 = velocity + 0.5 * dt * k2v;
    const k3x = v3;
    const k3v = computeAcceleration(x3, v3, stiffness, damping, mass);

    const x4 = value + dt * k3x;
    const v4 = velocity + dt * k3v;
    const k4x = v4;
    const k4v = computeAcceleration(x4, v4, stiffness, damping, mass);

    const nextValue = value + (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
    const nextVelocity = velocity + (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);

    elapsedMs += dt * 1000;

    if (Math.abs(1 - nextValue) <= REST_DELTA && Math.abs(nextVelocity) <= REST_SPEED) {
      value = 1;
      velocity = 0;
      settled = true;
    } else {
      value = nextValue;
      velocity = nextVelocity;
    }

    rawValues.push(value);
  }

  if (rawValues.at(-1) !== 1) {
    rawValues.push(1);
  }

  const keyframes: number[] = [];
  const lastIndex = rawValues.length - 1;

  for (let index = 0; index < SAMPLE_COUNT; index += 1) {
    const progress = index / (SAMPLE_COUNT - 1);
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

  const durationMs = Math.round(Math.min(elapsedMs * scale, MAX_DURATION_MS));
  const result: SpringCurveResult = { durationMs, cssLinear: `linear(${keyframes.join(", ")})` };

  if (CURVE_CACHE.size >= MAX_CACHE_SIZE) {
    const oldestKey = CURVE_CACHE.keys().next().value;
    if (oldestKey !== undefined) {
      CURVE_CACHE.delete(oldestKey);
    }
  }
  CURVE_CACHE.set(cacheKey, result);

  return result;
}
