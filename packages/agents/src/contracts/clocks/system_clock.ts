import type { ClockPort } from "../types/clock_port.js";

export class SystemClock implements ClockPort {
  nowMs(): number {
    return Date.now();
  }

  nowIso(): string {
    return new Date().toISOString();
  }
}
