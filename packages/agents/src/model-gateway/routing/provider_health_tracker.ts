import { SystemClock } from "../../contracts/index.js";

import type { ClockPort } from "../../contracts/index.js";
import type { ProviderEndpoint } from "../types/provider_endpoint.js";
import type { ProviderHealthSnapshot } from "../types/provider_health_snapshot.js";

export class ProviderHealthTracker {
  readonly #stats = new Map<
    string,
    {
      totalCalls: number;
      failedCalls: number;
      consecutiveFailures: number;
      avgTtftMs: number;
      avgInterTokenMs: number;
      circuitState: "closed" | "open" | "half-open";
      openUntilMs: number;
    }
  >();

  readonly #clock: ClockPort;
  readonly #failureThreshold: number;
  readonly #openDurationMs: number;

  constructor(options?: {
    readonly clock?: ClockPort;
    readonly failureThreshold?: number;
    readonly openDurationMs?: number;
  }) {
    this.#clock = options?.clock ?? new SystemClock();
    this.#failureThreshold = options?.failureThreshold ?? 2;
    this.#openDurationMs = options?.openDurationMs ?? 30_000;
  }

  recordSuccess(endpointId: string, ttftMs: number, interTokenMs: number): void {
    const entry = this.#getOrCreate(endpointId);
    entry.totalCalls += 1;
    entry.consecutiveFailures = 0;
    entry.circuitState = "closed";
    entry.openUntilMs = 0;
    entry.avgTtftMs = entry.totalCalls === 1 ? ttftMs : entry.avgTtftMs * 0.7 + ttftMs * 0.3;
    entry.avgInterTokenMs =
      entry.totalCalls === 1 ? interTokenMs : entry.avgInterTokenMs * 0.7 + interTokenMs * 0.3;
  }

  recordFailure(endpointId: string, httpStatus?: number): void {
    const entry = this.#getOrCreate(endpointId);
    entry.totalCalls += 1;
    entry.failedCalls += 1;
    entry.consecutiveFailures += 1;
    if (
      httpStatus === 429 ||
      (httpStatus !== undefined && httpStatus >= 500) ||
      entry.consecutiveFailures >= this.#failureThreshold
    ) {
      entry.circuitState = "open";
      entry.openUntilMs = this.#clock.nowMs() + this.#openDurationMs;
    }
  }

  isAvailable(endpointId: string): boolean {
    const entry = this.#stats.get(endpointId);
    if (entry === undefined) {
      return true;
    }
    if (entry.circuitState === "open") {
      if (this.#clock.nowMs() >= entry.openUntilMs) {
        entry.circuitState = "half-open";
        return true;
      }
      return false;
    }
    return true;
  }

  scoreEndpoint(
    endpoint: ProviderEndpoint,
    strategy: "latency-health-cost" | "lowest-cost" | "lowest-latency" = "latency-health-cost",
  ): number {
    const snap = this.getSnapshot(endpoint.endpointId);
    const unitCost = endpoint.pricing.inputPerMillionUsd + endpoint.pricing.outputPerMillionUsd * 2;
    const healthPenalty = snap.errorRate * 1000 + (snap.circuitState === "half-open" ? 250 : 0);

    switch (strategy) {
      case "lowest-cost": {
        return unitCost * 100 + healthPenalty;
      }
      case "lowest-latency": {
        return snap.avgTtftMs + snap.avgInterTokenMs * 5 + healthPenalty;
      }
      case "latency-health-cost": {
        return snap.avgTtftMs * 0.5 + unitCost * 5 + healthPenalty;
      }
    }
  }

  getSnapshot(endpointId: string): ProviderHealthSnapshot {
    const entry = this.#stats.get(endpointId);
    if (entry === undefined) {
      return {
        endpointId,
        avgTtftMs: 50,
        avgInterTokenMs: 10,
        errorRate: 0,
        consecutiveFailures: 0,
        circuitState: "closed",
        openUntilMs: 0,
      };
    }
    return {
      endpointId,
      avgTtftMs: entry.avgTtftMs,
      avgInterTokenMs: entry.avgInterTokenMs,
      errorRate: entry.totalCalls === 0 ? 0 : entry.failedCalls / entry.totalCalls,
      consecutiveFailures: entry.consecutiveFailures,
      circuitState: entry.circuitState,
      openUntilMs: entry.openUntilMs,
    };
  }

  #getOrCreate(endpointId: string): {
    totalCalls: number;
    failedCalls: number;
    consecutiveFailures: number;
    avgTtftMs: number;
    avgInterTokenMs: number;
    circuitState: "closed" | "open" | "half-open";
    openUntilMs: number;
  } {
    let entry = this.#stats.get(endpointId);
    if (entry === undefined) {
      entry = {
        totalCalls: 0,
        failedCalls: 0,
        consecutiveFailures: 0,
        avgTtftMs: 50,
        avgInterTokenMs: 10,
        circuitState: "closed",
        openUntilMs: 0,
      };
      this.#stats.set(endpointId, entry);
    }
    return entry;
  }
}
