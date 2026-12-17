import type { ClockPort } from "../types/clock_port.js";

export class DeterministicClock implements ClockPort {
  #currentMs: number;
  #monotonicMs: number;

  constructor(initialMs = 1_765_884_708_000) {
    this.#currentMs = initialMs;
    this.#monotonicMs = 0;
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
    if (deltaMs < 0) {
      throw new RangeError("Clock advance delta must be non-negative.");
    }
    this.#currentMs += deltaMs;
    this.#monotonicMs += deltaMs;
  }

  setNowMs(epochMs: number): void {
    this.#currentMs = epochMs;
  }
}
