import { monitorEventLoopDelay } from "node:perf_hooks";

import type { EventLoopLagSnapshot } from "../types/event_loop_lag_snapshot.js";

export class EventLoopLagMonitor {
  readonly #thresholdMs: number;
  readonly #resolutionMs: number;
  readonly #resetIntervalMs: number;
  #histogram: ReturnType<typeof monitorEventLoopDelay> | null = null;
  #resetTimer: ReturnType<typeof setInterval> | null = null;
  #forcedOverload = false;

  constructor(
    thresholdMs = 100,
    options?: {
      readonly resolutionMs?: number | undefined;
      readonly resetIntervalMs?: number | undefined;
    },
  ) {
    this.#thresholdMs = Number.isFinite(thresholdMs) ? Math.max(1, thresholdMs) : 100;
    this.#resolutionMs =
      options?.resolutionMs !== undefined && Number.isFinite(options.resolutionMs)
        ? Math.max(1, Math.floor(options.resolutionMs))
        : 20;
    this.#resetIntervalMs =
      options?.resetIntervalMs !== undefined &&
      Number.isFinite(options.resetIntervalMs) &&
      options.resetIntervalMs > 0
        ? Math.max(1, Math.floor(options.resetIntervalMs))
        : 5000;
  }

  start(): void {
    if (this.#histogram !== null) {
      return;
    }
    this.#histogram = monitorEventLoopDelay({ resolution: this.#resolutionMs });
    this.#histogram.enable();
    this.#resetTimer = setInterval(() => {
      this.#histogram?.reset();
    }, this.#resetIntervalMs);
    this.#resetTimer.unref();
  }

  stop(): void {
    if (this.#resetTimer !== null) {
      clearInterval(this.#resetTimer);
      this.#resetTimer = null;
    }
    if (this.#histogram !== null) {
      this.#histogram.disable();
      this.#histogram = null;
    }
  }

  reset(): void {
    this.#histogram?.reset();
  }

  isRunning(): boolean {
    return this.#histogram !== null;
  }

  getP99LagMs(): number {
    if (this.#histogram === null || this.#histogram.count === 0) {
      return 0;
    }
    return EventLoopLagMonitor.#nsToMs(this.#histogram.percentile(99));
  }

  getSnapshot(): EventLoopLagSnapshot {
    if (this.#histogram === null || this.#histogram.count === 0) {
      return {
        minMs: 0,
        maxMs: 0,
        meanMs: 0,
        p50Ms: 0,
        p95Ms: 0,
        p99Ms: 0,
        thresholdMs: this.#thresholdMs,
        isOverloaded: this.#forcedOverload,
      };
    }

    const maxMs = EventLoopLagMonitor.#nsToMs(this.#histogram.max);
    const rawMinMs = EventLoopLagMonitor.#nsToMs(this.#histogram.min);
    const minMs = rawMinMs > maxMs ? maxMs : rawMinMs;
    const meanMs = EventLoopLagMonitor.#nsToMs(this.#histogram.mean);
    const p50Ms = EventLoopLagMonitor.#nsToMs(this.#histogram.percentile(50));
    const p95Ms = EventLoopLagMonitor.#nsToMs(this.#histogram.percentile(95));
    const p99Ms = EventLoopLagMonitor.#nsToMs(this.#histogram.percentile(99));

    return {
      minMs,
      maxMs,
      meanMs,
      p50Ms,
      p95Ms,
      p99Ms,
      thresholdMs: this.#thresholdMs,
      isOverloaded: this.#forcedOverload || p99Ms > this.#thresholdMs,
    };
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

  static #nsToMs(ns: number): number {
    return Number.isFinite(ns) && ns >= 0 ? ns / 1_000_000 : 0;
  }
}
