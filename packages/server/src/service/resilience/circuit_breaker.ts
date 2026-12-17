import type { ClockPort } from "../../domain/index.js";

export class CircuitBreaker {
  readonly #failureThreshold: number;
  readonly #windowMs: number;
  readonly #openDurationMs: number;
  readonly #mode: "rollingWindow" | "consecutive";
  readonly #halfOpenMaxProbes: number;
  readonly #halfOpenSuccessThreshold: number;
  readonly #clock: ClockPort;
  readonly #onStateChange:
    | ((event: {
        readonly from: "closed" | "open" | "halfOpen";
        readonly to: "closed" | "open" | "halfOpen";
        readonly monotonicMs: number;
      }) => void)
    | undefined;
  readonly #failureTimestamps: number[] = [];
  #consecutiveFailures = 0;
  #state: "closed" | "open" | "halfOpen" = "closed";
  #openedAtMs = 0;
  #activeHalfOpenProbes = 0;
  #halfOpenSuccessCount = 0;

  constructor(options: {
    readonly clock: ClockPort;
    readonly failureThreshold?: number;
    readonly windowMs?: number;
    readonly openDurationMs?: number;
    readonly mode?: "rollingWindow" | "consecutive";
    readonly halfOpenMaxProbes?: number;
    readonly halfOpenSuccessThreshold?: number;
    readonly onStateChange?: (event: {
      readonly from: "closed" | "open" | "halfOpen";
      readonly to: "closed" | "open" | "halfOpen";
      readonly monotonicMs: number;
    }) => void;
  }) {
    this.#clock = options.clock;
    this.#failureThreshold = CircuitBreaker.#requirePositiveInt(
      options.failureThreshold,
      5,
      "failureThreshold",
    );
    this.#windowMs = CircuitBreaker.#requirePositiveNumber(options.windowMs, 10_000, "windowMs");
    this.#openDurationMs = CircuitBreaker.#requirePositiveNumber(
      options.openDurationMs,
      5000,
      "openDurationMs",
    );
    this.#mode = options.mode ?? "rollingWindow";
    this.#halfOpenMaxProbes = CircuitBreaker.#requirePositiveInt(
      options.halfOpenMaxProbes,
      1,
      "halfOpenMaxProbes",
    );
    this.#halfOpenSuccessThreshold = CircuitBreaker.#requirePositiveInt(
      options.halfOpenSuccessThreshold,
      1,
      "halfOpenSuccessThreshold",
    );
    this.#onStateChange = options.onStateChange;
  }

  get state(): "closed" | "open" | "halfOpen" {
    const now = this.#clock.monotonicMs();
    if (this.#state === "open" && now - this.#openedAtMs >= this.#openDurationMs) {
      this.#transitionTo("halfOpen", now);
    }
    return this.#state;
  }

  canExecute(): boolean {
    const current = this.state;
    if (current === "open") {
      return false;
    }
    if (current === "halfOpen") {
      if (this.#activeHalfOpenProbes >= this.#halfOpenMaxProbes) {
        return false;
      }
      this.#activeHalfOpenProbes += 1;
      return true;
    }
    return true;
  }

  recordSuccess(): void {
    const now = this.#clock.monotonicMs();
    const current = this.state;
    if (current === "halfOpen") {
      this.#activeHalfOpenProbes = Math.max(0, this.#activeHalfOpenProbes - 1);
      this.#halfOpenSuccessCount += 1;
      if (this.#halfOpenSuccessCount >= this.#halfOpenSuccessThreshold) {
        this.#transitionTo("closed", now);
      }
      return;
    }
    if (current === "closed" && this.#mode === "consecutive") {
      this.#consecutiveFailures = 0;
      this.#failureTimestamps.length = 0;
    }
  }

  recordFailure(): void {
    const now = this.#clock.monotonicMs();
    const current = this.state;
    if (current === "halfOpen") {
      this.#activeHalfOpenProbes = Math.max(0, this.#activeHalfOpenProbes - 1);
      this.#transitionTo("open", now);
      return;
    }
    if (current === "open") {
      return;
    }
    if (this.#mode === "consecutive") {
      this.#consecutiveFailures += 1;
      if (this.#consecutiveFailures >= this.#failureThreshold) {
        this.#transitionTo("open", now);
      }
      return;
    }

    this.#failureTimestamps.push(now);
    this.#pruneWindow(now);
    if (this.#failureTimestamps.length >= this.#failureThreshold) {
      this.#transitionTo("open", now);
    }
  }

  releaseHalfOpenProbe(): void {
    if (this.#state === "halfOpen") {
      this.#activeHalfOpenProbes = Math.max(0, this.#activeHalfOpenProbes - 1);
    }
  }

  reset(): void {
    const now = this.#clock.monotonicMs();
    if (this.#state !== "closed") {
      this.#transitionTo("closed", now);
    } else {
      this.#failureTimestamps.length = 0;
      this.#consecutiveFailures = 0;
      this.#activeHalfOpenProbes = 0;
      this.#halfOpenSuccessCount = 0;
    }
    this.#openedAtMs = 0;
  }

  getSnapshot(): {
    readonly state: "closed" | "open" | "halfOpen";
    readonly mode: "rollingWindow" | "consecutive";
    readonly failureCount: number;
    readonly failureThreshold: number;
    readonly windowMs: number;
    readonly openDurationMs: number;
    readonly openedAtMs: number;
    readonly activeHalfOpenProbes: number;
    readonly halfOpenMaxProbes: number;
    readonly halfOpenSuccessCount: number;
    readonly halfOpenSuccessThreshold: number;
  } {
    const currentState = this.state;
    const now = this.#clock.monotonicMs();
    if (this.#mode === "rollingWindow") {
      this.#pruneWindow(now);
    }
    return Object.freeze({
      state: currentState,
      mode: this.#mode,
      failureCount:
        this.#mode === "consecutive" ? this.#consecutiveFailures : this.#failureTimestamps.length,
      failureThreshold: this.#failureThreshold,
      windowMs: this.#windowMs,
      openDurationMs: this.#openDurationMs,
      openedAtMs: this.#openedAtMs,
      activeHalfOpenProbes: this.#activeHalfOpenProbes,
      halfOpenMaxProbes: this.#halfOpenMaxProbes,
      halfOpenSuccessCount: this.#halfOpenSuccessCount,
      halfOpenSuccessThreshold: this.#halfOpenSuccessThreshold,
    });
  }

  #pruneWindow(nowMs: number): void {
    const cutoff = nowMs - this.#windowMs;
    while (this.#failureTimestamps.length > 0 && (this.#failureTimestamps[0] ?? nowMs) < cutoff) {
      this.#failureTimestamps.shift();
    }
  }

  #transitionTo(next: "closed" | "open" | "halfOpen", nowMs: number): void {
    const from = this.#state;
    if (from === next) {
      return;
    }
    this.#state = next;
    if (next === "open") {
      this.#openedAtMs = nowMs;
      this.#activeHalfOpenProbes = 0;
      this.#halfOpenSuccessCount = 0;
    } else if (next === "halfOpen") {
      this.#activeHalfOpenProbes = 0;
      this.#halfOpenSuccessCount = 0;
    } else {
      this.#failureTimestamps.length = 0;
      this.#consecutiveFailures = 0;
      this.#activeHalfOpenProbes = 0;
      this.#halfOpenSuccessCount = 0;
    }
    if (this.#onStateChange !== undefined) {
      try {
        this.#onStateChange({ from, to: next, monotonicMs: nowMs });
      } catch {
        // Never allow state change observers to disrupt breaker transitions.
      }
    }
  }

  static #requirePositiveInt(value: number | undefined, fallback: number, name: string): number {
    if (value === undefined) {
      return fallback;
    }
    if (!Number.isFinite(value) || value < 1) {
      throw new RangeError(`${name} must be a finite number >= 1.`);
    }
    return Math.floor(value);
  }

  static #requirePositiveNumber(value: number | undefined, fallback: number, name: string): number {
    if (value === undefined) {
      return fallback;
    }
    if (!Number.isFinite(value) || value <= 0) {
      throw new RangeError(`${name} must be a finite positive number.`);
    }
    return value;
  }
}
