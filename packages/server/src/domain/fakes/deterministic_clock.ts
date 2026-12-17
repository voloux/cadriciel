import type { ClockPort } from "../types/clock_port.js";

export class DeterministicClock implements ClockPort {
  #currentMs: number;
  #monotonicMs: number;

  constructor(initialMs = 1_765_884_708_000, initialMonotonicMs = 0) {
    if (!Number.isFinite(initialMs)) {
      throw new RangeError("Initial clock epoch milliseconds must be a finite number.");
    }
    if (!Number.isFinite(initialMonotonicMs) || initialMonotonicMs < 0) {
      throw new RangeError("Initial monotonic milliseconds must be a finite non-negative number.");
    }
    this.#currentMs = initialMs;
    this.#monotonicMs = initialMonotonicMs;
  }

  nowMs(): number {
    return this.#currentMs;
  }

  nowIso(): string {
    return new Date(this.#currentMs).toISOString();
  }

  monotonicMs(): number {
    return this.#monotonicMs;
  }

  advanceBy(deltaMs: number): void {
    if (!Number.isFinite(deltaMs) || deltaMs < 0) {
      throw new RangeError("Clock advance delta must be a finite non-negative number.");
    }
    this.#currentMs += deltaMs;
    this.#monotonicMs += deltaMs;
  }

  setNowMs(epochMs: number): void {
    if (!Number.isFinite(epochMs)) {
      throw new RangeError("Clock epoch milliseconds must be a finite number.");
    }
    this.#currentMs = epochMs;
  }
}
