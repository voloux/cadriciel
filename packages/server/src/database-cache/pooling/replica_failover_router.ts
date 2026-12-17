import { SystemClock } from "../../domain/index.js";

import type { ClockPort } from "../../domain/index.js";

export class ReplicaFailoverRouter {
  readonly #primaryUrl: string;
  readonly #replicas: Array<{
    readonly url: string;
    healthy: boolean;
    errorCount: number;
    lagMs: number;
    unhealthySinceMs: number | null;
    halfOpenProbeInFlight: boolean;
  }>;
  readonly #maxLagMs: number;
  readonly #errorThreshold: number;
  readonly #clock: ClockPort;
  readonly #cooldownMs: number;
  #roundRobinIndex = 0;

  constructor(options: {
    readonly primaryUrl: string;
    readonly replicaUrls?: readonly string[];
    readonly maxReplicaLagMs?: number;
    readonly errorThreshold?: number;
    readonly clock?: ClockPort;
    readonly cooldownMs?: number;
  }) {
    this.#primaryUrl = options.primaryUrl;
    this.#maxLagMs =
      options.maxReplicaLagMs !== undefined && Number.isFinite(options.maxReplicaLagMs)
        ? Math.max(0, options.maxReplicaLagMs)
        : 250;
    this.#errorThreshold = Math.max(1, Math.floor(options.errorThreshold ?? 3));
    this.#clock = options.clock ?? new SystemClock();
    this.#cooldownMs =
      options.cooldownMs !== undefined && Number.isFinite(options.cooldownMs)
        ? Math.max(0, options.cooldownMs)
        : 30_000;

    const seen = new Set<string>();
    this.#replicas = [];
    for (const url of options.replicaUrls ?? []) {
      if (url.length === 0 || seen.has(url)) {
        continue;
      }
      seen.add(url);
      this.#replicas.push({
        url,
        healthy: true,
        errorCount: 0,
        lagMs: 0,
        unhealthySinceMs: null,
        halfOpenProbeInFlight: false,
      });
    }
  }

  selectEndpoint(preferReplica: boolean): string {
    if (!preferReplica || this.#replicas.length === 0) {
      return this.#primaryUrl;
    }
    const now = this.#clock.monotonicMs();
    const healthyCandidates = this.#replicas.filter(
      (replica) =>
        replica.healthy && Number.isFinite(replica.lagMs) && replica.lagMs <= this.#maxLagMs,
    );
    const halfOpenCandidates = this.#replicas.filter(
      (replica) =>
        !replica.healthy &&
        !replica.halfOpenProbeInFlight &&
        replica.unhealthySinceMs !== null &&
        now - replica.unhealthySinceMs >= this.#cooldownMs &&
        Number.isFinite(replica.lagMs) &&
        replica.lagMs <= this.#maxLagMs,
    );

    const candidates = [...healthyCandidates, ...halfOpenCandidates];
    if (candidates.length === 0) {
      return this.#primaryUrl;
    }
    const chosen = candidates[this.#roundRobinIndex % candidates.length];
    this.#roundRobinIndex += 1;
    if (chosen === undefined) {
      return this.#primaryUrl;
    }
    if (!chosen.healthy) {
      chosen.halfOpenProbeInFlight = true;
    }
    return chosen.url;
  }

  reportReplicaLag(url: string, lagMs: number): void {
    const replica = this.#replicas.find((entry) => entry.url === url);
    if (replica !== undefined) {
      replica.lagMs = lagMs;
    }
  }

  reportReplicaError(url: string): void {
    const replica = this.#replicas.find((entry) => entry.url === url);
    if (replica !== undefined) {
      if (!replica.healthy && replica.halfOpenProbeInFlight) {
        replica.halfOpenProbeInFlight = false;
        replica.unhealthySinceMs = this.#clock.monotonicMs();
        replica.errorCount += 1;
        return;
      }
      replica.errorCount += 1;
      if (replica.errorCount >= this.#errorThreshold) {
        replica.healthy = false;
        replica.unhealthySinceMs = this.#clock.monotonicMs();
        replica.halfOpenProbeInFlight = false;
      }
    }
  }

  reportReplicaSuccess(url: string): void {
    const replica = this.#replicas.find((entry) => entry.url === url);
    if (replica !== undefined) {
      replica.healthy = true;
      replica.errorCount = 0;
      replica.unhealthySinceMs = null;
      replica.halfOpenProbeInFlight = false;
    }
  }

  markReplicaRecovered(url: string): void {
    this.reportReplicaSuccess(url);
  }

  getMaxObservedLagMs(): number {
    if (this.#replicas.length === 0) {
      return 0;
    }
    let healthyCount = 0;
    let maxLag = 0;
    for (const replica of this.#replicas) {
      if (!replica.healthy) {
        continue;
      }
      healthyCount += 1;
      if (!Number.isFinite(replica.lagMs)) {
        return Number.POSITIVE_INFINITY;
      }
      if (replica.lagMs > maxLag) {
        maxLag = replica.lagMs;
      }
    }
    if (healthyCount === 0) {
      return Number.POSITIVE_INFINITY;
    }
    return maxLag;
  }
}
