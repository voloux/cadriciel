import type { ClockPort } from "../types/clock_port.js";

export class SystemClock implements ClockPort {
  nowMs(): number {
    return Date.now();
  }

  nowIso(): string {
    return new Date(Date.now()).toISOString();
  }

  monotonicMs(): number {
    return globalThis.performance.now();
  }
}
