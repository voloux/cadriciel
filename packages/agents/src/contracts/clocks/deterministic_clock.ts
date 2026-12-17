import type { ClockPort } from "../types/clock_port.js";

export class DeterministicClock implements ClockPort {
  #currentMs: number;

  constructor(initialMs = 1_797_436_800_000) {
    this.#currentMs = initialMs;
  }

  nowMs(): number {
    return this.#currentMs;
  }

  nowIso(): string {
    return new Date(this.#currentMs).toISOString();
  }

  advance(deltaMs: number): void {
    this.#currentMs += deltaMs;
  }

  set(epochMs: number): void {
    this.#currentMs = epochMs;
  }
}
