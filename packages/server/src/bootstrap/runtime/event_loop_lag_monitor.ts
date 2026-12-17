import { monitorEventLoopDelay } from "node:perf_hooks";

export class EventLoopLagMonitor {
  readonly #thresholdMs: number;
  #histogram: ReturnType<typeof monitorEventLoopDelay> | null = null;
  #forcedOverload = false;

  constructor(thresholdMs = 100) {
    this.#thresholdMs = Math.max(1, thresholdMs);
  }

  start(): void {
    if (this.#histogram !== null) {
      return;
    }
    this.#histogram = monitorEventLoopDelay({ resolution: 20 });
    this.#histogram.enable();
  }

  stop(): void {
    if (this.#histogram !== null) {
      this.#histogram.disable();
      this.#histogram = null;
    }
  }

  getP99LagMs(): number {
    if (this.#histogram === null) {
      return 0;
    }
    const ns = this.#histogram.percentile(99);
    return Number.isFinite(ns) ? ns / 1_000_000 : 0;
  }

  isOverloaded(): boolean {
    if (this.#forcedOverload) {
      return true;
    }
    return this.getP99LagMs() > this.#thresholdMs;
  }

  setForcedOverloadForTesting(overloaded: boolean): void {
    this.#forcedOverload = overloaded;
  }
}
