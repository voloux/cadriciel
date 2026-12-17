import type { ClockPort } from "../../domain/index.js";

export class CircuitBreaker {
  readonly #failureThreshold: number;
  readonly #windowMs: number;
  readonly #openDurationMs: number;
  readonly #clock: ClockPort;
  readonly #failureTimestamps: number[] = [];
  #state: "closed" | "open" | "halfOpen" = "closed";
  #openedAtMs = 0;

  constructor(options: {
    readonly clock: ClockPort;
    readonly failureThreshold?: number;
    readonly windowMs?: number;
    readonly openDurationMs?: number;
  }) {
    this.#clock = options.clock;
    this.#failureThreshold = Math.max(1, options.failureThreshold ?? 5);
    this.#windowMs = Math.max(100, options.windowMs ?? 10_000);
    this.#openDurationMs = Math.max(100, options.openDurationMs ?? 5000);
  }

  get state(): "closed" | "open" | "halfOpen" {
    if (
      this.#state === "open" &&
      this.#clock.monotonicMs() - this.#openedAtMs >= this.#openDurationMs
    ) {
      this.#state = "halfOpen";
    }
    return this.#state;
  }

  canExecute(): boolean {
    return this.state !== "open";
  }

  recordSuccess(): void {
    this.#failureTimestamps.length = 0;
    this.#state = "closed";
  }

  recordFailure(): void {
    const now = this.#clock.monotonicMs();
    if (this.#state === "halfOpen") {
      this.#state = "open";
      this.#openedAtMs = now;
      return;
    }
    this.#failureTimestamps.push(now);
    const cutoff = now - this.#windowMs;
    while (this.#failureTimestamps.length > 0 && (this.#failureTimestamps[0] ?? now) < cutoff) {
      this.#failureTimestamps.shift();
    }
    if (this.#failureTimestamps.length >= this.#failureThreshold) {
      this.#state = "open";
      this.#openedAtMs = now;
    }
  }
}
