import { BaseModel } from "../../core/mvc/index.js";

import type { SpringConfig } from "../types/spring_config.js";
import type { SpringState } from "../types/spring_state.js";

export class SpringPhysicsModel extends BaseModel<SpringState> {
  static readonly MAX_STEP_SECONDS = 0.064;
  static readonly MIN_MASS = 0.001;
  static readonly DEFAULT_REST_DELTA = 0.005;
  static readonly DEFAULT_REST_SPEED = 0.01;
  // RK4 is only stable while (fastest decay/oscillation rate) x (step) stays below ~2.78. Longer
  // frames are split into sub-steps that keep the product at or below this margin.
  static readonly MAX_RATE_STEP_PRODUCT = 2;
  static readonly MAX_SUB_STEPS = 256;
  static readonly STEP_SECONDS = 1 / 120;
  static readonly DEFAULT_MAX_DURATION_MS = 5000;
  static readonly DEFAULT_SAMPLE_COUNT = 24;
  static readonly PRECISION_SCALE = 10_000;

  #config: SpringConfig;
  #target: number;

  constructor(
    config: SpringConfig = { stiffness: 320, damping: 28, mass: 1 },
    initialState: SpringState = { value: 0, velocity: 0, settled: true },
    target = initialState.value,
  ) {
    super(initialState);
    this.#config = config;
    this.#target = target;
  }

  static integrate(
    state: SpringState,
    target: number,
    config: SpringConfig,
    deltaSeconds: number,
  ): SpringState {
    if (deltaSeconds <= 0) {
      return state;
    }

    const dt = Math.min(deltaSeconds, SpringPhysicsModel.MAX_STEP_SECONDS);
    const mass = Math.max(config.mass, SpringPhysicsModel.MIN_MASS);
    const { stiffness, damping } = config;
    const restDelta = config.restDelta ?? SpringPhysicsModel.DEFAULT_REST_DELTA;
    const restSpeed = config.restSpeed ?? SpringPhysicsModel.DEFAULT_REST_SPEED;

    // Upper bound on the system's fastest rate: the natural frequency when under-damped, the
    // damping rate when over-damped.
    const fastestRate = Math.max(Math.sqrt(stiffness / mass), damping / mass);
    const subSteps = Math.max(
      1,
      Math.ceil((dt * fastestRate) / SpringPhysicsModel.MAX_RATE_STEP_PRODUCT),
    );

    // A spring too stiff to integrate within the sub-step budget moves faster than a frame can
    // show, and a non-finite config can never converge: both land on the target instead of
    // diverging and keeping the animation loop alive forever.
    if (!Number.isFinite(subSteps) || subSteps > SpringPhysicsModel.MAX_SUB_STEPS) {
      return { value: target, velocity: 0, settled: true };
    }

    const stepSeconds = dt / subSteps;
    let nextValue = state.value;
    let nextVelocity = state.velocity;
    for (let step = 0; step < subSteps; step += 1) {
      const next = SpringPhysicsModel.#integrateStep(
        nextValue,
        nextVelocity,
        target,
        stiffness,
        damping,
        mass,
        stepSeconds,
      );
      nextValue = next.value;
      nextVelocity = next.velocity;
    }

    const isSettled =
      Math.abs(target - nextValue) <= restDelta && Math.abs(nextVelocity) <= restSpeed;

    if (isSettled) {
      return { value: target, velocity: 0, settled: true };
    }

    return { value: nextValue, velocity: nextVelocity, settled: false };
  }

  static #computeAcceleration(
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

  static #integrateStep(
    x: number,
    v: number,
    target: number,
    stiffness: number,
    damping: number,
    mass: number,
    dt: number,
  ): { readonly value: number; readonly velocity: number } {
    const k1x = v;
    const k1v = SpringPhysicsModel.#computeAcceleration(x, v, target, stiffness, damping, mass);

    const x2 = x + 0.5 * dt * k1x;
    const v2 = v + 0.5 * dt * k1v;
    const k2x = v2;
    const k2v = SpringPhysicsModel.#computeAcceleration(x2, v2, target, stiffness, damping, mass);

    const x3 = x + 0.5 * dt * k2x;
    const v3 = v + 0.5 * dt * k2v;
    const k3x = v3;
    const k3v = SpringPhysicsModel.#computeAcceleration(x3, v3, target, stiffness, damping, mass);

    const x4 = x + dt * k3x;
    const v4 = v + dt * k3v;
    const k4x = v4;
    const k4v = SpringPhysicsModel.#computeAcceleration(x4, v4, target, stiffness, damping, mass);

    return {
      value: x + (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x),
      velocity: v + (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v),
    };
  }

  getConfig(): Readonly<SpringConfig> {
    return this.#config;
  }

  setConfig(config: SpringConfig): void {
    this.#config = config;
  }

  getTarget(): number {
    return this.#target;
  }

  setTarget(target: number): void {
    this.#target = target;
    const current = this.getState();
    if (current.settled && current.value !== target) {
      this.setState({ value: current.value, velocity: current.velocity, settled: false });
    }
  }

  setSpringState(next: SpringState): void {
    this.setState(next);
  }

  jump(value: number): void {
    this.#target = value;
    this.setState({ value, velocity: 0, settled: true });
  }

  step(deltaSeconds: number): SpringState {
    const next = SpringPhysicsModel.integrate(
      this.getState(),
      this.#target,
      this.#config,
      deltaSeconds,
    );
    this.setState(next);
    return next;
  }
}
