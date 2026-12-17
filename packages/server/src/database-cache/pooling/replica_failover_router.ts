export class ReplicaFailoverRouter {
  readonly #primaryUrl: string;
  readonly #replicas: Array<{
    readonly url: string;
    healthy: boolean;
    errorCount: number;
    lagMs: number;
  }>;
  readonly #maxLagMs: number;
  readonly #errorThreshold: number;
  #roundRobinIndex = 0;

  constructor(options: {
    readonly primaryUrl: string;
    readonly replicaUrls?: readonly string[];
    readonly maxReplicaLagMs?: number;
    readonly errorThreshold?: number;
  }) {
    this.#primaryUrl = options.primaryUrl;
    this.#maxLagMs = options.maxReplicaLagMs ?? 250;
    this.#errorThreshold = Math.max(1, options.errorThreshold ?? 3);
    this.#replicas = (options.replicaUrls ?? []).map((url) => ({
      url,
      healthy: true,
      errorCount: 0,
      lagMs: 0,
    }));
  }

  selectEndpoint(preferReplica: boolean): string {
    if (!preferReplica || this.#replicas.length === 0) {
      return this.#primaryUrl;
    }
    const candidates = this.#replicas.filter(
      (replica) => replica.healthy && replica.lagMs <= this.#maxLagMs,
    );
    if (candidates.length === 0) {
      return this.#primaryUrl;
    }
    const chosen = candidates[this.#roundRobinIndex % candidates.length];
    this.#roundRobinIndex += 1;
    return chosen?.url ?? this.#primaryUrl;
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
      replica.errorCount += 1;
      if (replica.errorCount >= this.#errorThreshold) {
        replica.healthy = false;
      }
    }
  }

  markReplicaRecovered(url: string): void {
    const replica = this.#replicas.find((entry) => entry.url === url);
    if (replica !== undefined) {
      replica.healthy = true;
      replica.errorCount = 0;
    }
  }

  getMaxObservedLagMs(): number {
    let maxLag = 0;
    for (const replica of this.#replicas) {
      if (replica.healthy && replica.lagMs > maxLag) {
        maxLag = replica.lagMs;
      }
    }
    return maxLag;
  }
}
