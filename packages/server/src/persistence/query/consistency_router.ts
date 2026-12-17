import type { ClockPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type { ConsistencyTier, RelationalStorePort } from "../../ports/index.js";

export class ConsistencyRouter {
  static readonly #DEFAULT_MAX_REPLICA_LAG_MS = 250;
  static readonly #DEFAULT_MAX_SESSION_ENTRIES = 10_000;

  readonly #ambientContext: AmbientContextStore;
  readonly #database: RelationalStorePort;
  readonly #clock: ClockPort;
  readonly #maxReplicaLagMs: number;
  readonly #sessionStickinessTtlMs: number;
  readonly #maxSessionEntries: number;
  readonly #sessionWrites = new Map<string, number>();

  constructor(options: {
    readonly ambientContext: AmbientContextStore;
    readonly database: RelationalStorePort;
    readonly clock: ClockPort;
    readonly maxReplicaLagMs?: number;
    readonly sessionStickinessTtlMs?: number;
    readonly maxSessionEntries?: number;
  }) {
    this.#ambientContext = options.ambientContext;
    this.#database = options.database;
    this.#clock = options.clock;
    this.#maxReplicaLagMs = ConsistencyRouter.#normalizeNonNegative(
      options.maxReplicaLagMs,
      ConsistencyRouter.#DEFAULT_MAX_REPLICA_LAG_MS,
    );
    this.#sessionStickinessTtlMs = ConsistencyRouter.#normalizeNonNegative(
      options.sessionStickinessTtlMs,
      this.#maxReplicaLagMs,
    );
    const rawMaxEntries = options.maxSessionEntries;
    this.#maxSessionEntries =
      rawMaxEntries !== undefined && Number.isFinite(rawMaxEntries) && rawMaxEntries >= 1
        ? Math.trunc(rawMaxEntries)
        : ConsistencyRouter.#DEFAULT_MAX_SESSION_ENTRIES;
  }

  recordSessionWrite(
    sessionKey: string,
    scopeKey: string,
    nowMs = this.#clock.monotonicMs(),
  ): void {
    if (
      sessionKey.length === 0 ||
      scopeKey.length === 0 ||
      !Number.isFinite(nowMs) ||
      this.#sessionStickinessTtlMs <= 0
    ) {
      return;
    }
    const compositeKey = `${sessionKey}\0${scopeKey}`;
    const existing = this.#sessionWrites.get(compositeKey);
    const nextTimestamp = existing === undefined ? nowMs : Math.max(existing, nowMs);
    if (existing !== undefined) {
      this.#sessionWrites.delete(compositeKey);
    }
    this.#sessionWrites.set(compositeKey, nextTimestamp);
    if (this.#sessionWrites.size > this.#maxSessionEntries) {
      this.#pruneExpiredSessionWrites(nowMs);
      while (this.#sessionWrites.size > this.#maxSessionEntries) {
        const oldestKey = this.#sessionWrites.keys().next().value;
        if (oldestKey === undefined) {
          break;
        }
        this.#sessionWrites.delete(oldestKey);
      }
    }
  }

  resolve(
    requested: ConsistencyTier | undefined,
    scopeKey: string,
    options?: { readonly sessionKey?: string | undefined },
  ): {
    readonly target: "primary" | "replica";
    readonly replicaLagMs: number;
    readonly lagExceeded: boolean;
  };
  resolve(options: {
    readonly consistency?: ConsistencyTier | undefined;
    readonly scopeKey: string;
    readonly sessionKey?: string | undefined;
  }): {
    readonly target: "primary" | "replica";
    readonly replicaLagMs: number;
    readonly lagExceeded: boolean;
  };
  resolve(
    requestedOrOptions:
      | ConsistencyTier
      | undefined
      | {
          readonly consistency?: ConsistencyTier | undefined;
          readonly scopeKey: string;
          readonly sessionKey?: string | undefined;
        },
    scopeKeyArg?: string,
    extraOptions?: { readonly sessionKey?: string | undefined },
  ): {
    readonly target: "primary" | "replica";
    readonly replicaLagMs: number;
    readonly lagExceeded: boolean;
  } {
    let requested: ConsistencyTier | undefined;
    let scopeKey: string;
    let explicitSessionKey: string | undefined;

    if (typeof requestedOrOptions === "object") {
      requested = requestedOrOptions.consistency;
      scopeKey = requestedOrOptions.scopeKey;
      explicitSessionKey = requestedOrOptions.sessionKey;
    } else {
      requested = requestedOrOptions;
      scopeKey = scopeKeyArg ?? "";
      explicitSessionKey = extraOptions?.sessionKey;
    }

    const rawLagMs = this.#database.getReplicaLagMs();
    const lagInvalid = !Number.isFinite(rawLagMs) || rawLagMs < 0;
    const lagExceeded = lagInvalid || rawLagMs > this.#maxReplicaLagMs;
    const frame = this.#ambientContext.getCurrent();
    if (frame?.activeTransaction !== null && frame?.activeTransaction !== undefined) {
      return { target: "primary", replicaLagMs: rawLagMs, lagExceeded };
    }

    const tier = requested ?? "readYourWrites";
    if (tier === "primary") {
      return { target: "primary", replicaLagMs: rawLagMs, lagExceeded };
    }
    if (lagExceeded) {
      return { target: "primary", replicaLagMs: rawLagMs, lagExceeded: true };
    }
    if (tier === "eventual") {
      return { target: "replica", replicaLagMs: rawLagMs, lagExceeded: false };
    }

    const nowMs = this.#clock.monotonicMs();
    const lastWriteMs = this.#ambientContext.getLastWriteMs(scopeKey);
    if (lastWriteMs !== undefined) {
      const elapsedSinceWriteMs = nowMs - lastWriteMs;
      if (elapsedSinceWriteMs <= Math.max(rawLagMs, this.#maxReplicaLagMs)) {
        return { target: "primary", replicaLagMs: rawLagMs, lagExceeded: false };
      }
    }

    const sessionKey = explicitSessionKey ?? frame?.actor?.subjectId;
    if (sessionKey !== undefined && sessionKey.length > 0 && this.#sessionStickinessTtlMs > 0) {
      const compositeKey = `${sessionKey}\0${scopeKey}`;
      const lastSessionWriteMs = this.#sessionWrites.get(compositeKey);
      if (lastSessionWriteMs !== undefined) {
        const elapsedMs = nowMs - lastSessionWriteMs;
        if (elapsedMs <= Math.max(rawLagMs, this.#sessionStickinessTtlMs)) {
          return { target: "primary", replicaLagMs: rawLagMs, lagExceeded: false };
        }
        this.#sessionWrites.delete(compositeKey);
      }
    }

    return { target: "replica", replicaLagMs: rawLagMs, lagExceeded: false };
  }

  #pruneExpiredSessionWrites(nowMs: number): void {
    const windowMs = Math.max(this.#maxReplicaLagMs, this.#sessionStickinessTtlMs);
    for (const [key, timestampMs] of this.#sessionWrites.entries()) {
      if (nowMs - timestampMs > windowMs) {
        this.#sessionWrites.delete(key);
      }
    }
  }

  static #normalizeNonNegative(raw: number | undefined, fallback: number): number {
    if (raw === undefined) {
      return fallback;
    }
    if (Number.isFinite(raw) && raw >= 0) {
      return raw;
    }
    return 0;
  }
}
