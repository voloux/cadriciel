import type { ClockPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type { ConsistencyTier, RelationalStorePort } from "../../ports/index.js";

export class ConsistencyRouter {
  readonly #ambientContext: AmbientContextStore;
  readonly #database: RelationalStorePort;
  readonly #clock: ClockPort;
  readonly #maxReplicaLagMs: number;

  constructor(options: {
    readonly ambientContext: AmbientContextStore;
    readonly database: RelationalStorePort;
    readonly clock: ClockPort;
    readonly maxReplicaLagMs?: number;
  }) {
    this.#ambientContext = options.ambientContext;
    this.#database = options.database;
    this.#clock = options.clock;
    this.#maxReplicaLagMs = options.maxReplicaLagMs ?? 250;
  }

  resolve(
    requested: ConsistencyTier | undefined,
    scopeKey: string,
  ): {
    readonly target: "primary" | "replica";
    readonly replicaLagMs: number;
    readonly lagExceeded: boolean;
  } {
    const lagMs = this.#database.getReplicaLagMs();
    const lagExceeded = lagMs > this.#maxReplicaLagMs;
    const frame = this.#ambientContext.getCurrent();
    if (frame?.activeTransaction !== null && frame?.activeTransaction !== undefined) {
      return { target: "primary", replicaLagMs: lagMs, lagExceeded };
    }
    const tier = requested ?? "readYourWrites";
    if (tier === "primary") {
      return { target: "primary", replicaLagMs: lagMs, lagExceeded };
    }
    if (tier === "eventual") {
      return { target: lagExceeded ? "primary" : "replica", replicaLagMs: lagMs, lagExceeded };
    }
    const lastWriteMs = this.#ambientContext.getLastWriteMs(scopeKey);
    if (lastWriteMs !== undefined) {
      const elapsedSinceWriteMs = this.#clock.monotonicMs() - lastWriteMs;
      if (elapsedSinceWriteMs <= Math.max(lagMs, this.#maxReplicaLagMs)) {
        return { target: "primary", replicaLagMs: lagMs, lagExceeded };
      }
    }
    if (lagExceeded) {
      return { target: "primary", replicaLagMs: lagMs, lagExceeded: true };
    }
    return { target: "replica", replicaLagMs: lagMs, lagExceeded: false };
  }
}
