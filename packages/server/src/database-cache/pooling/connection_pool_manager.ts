import { err, ok, transientFault } from "../../result-pipeline/index.js";

import type { ClockPort } from "../../domain/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { PoolConfig } from "../types/pool_config.js";
import type { PoolMetrics } from "../types/pool_metrics.js";

export class ConnectionPoolManager<TConnection> {
  readonly #config: Required<PoolConfig>;
  readonly #clock: ClockPort;
  readonly #createConnection: (credentialVersion: number) => Promise<TConnection>;
  readonly #destroyConnection: (conn: TConnection) => Promise<void>;
  readonly #probeConnection?: (conn: TConnection) => Promise<boolean>;

  readonly #idle: Array<{
    readonly connection: TConnection;
    readonly createdAtMs: number;
    readonly lastUsedAtMs: number;
    readonly credentialVersion: number;
  }> = [];
  readonly #waiters: Array<{
    readonly resolve: (res: Result<TConnection, PlatformFault>) => void;
    readonly timer: ReturnType<typeof setTimeout>;
  }> = [];
  #activeCount = 0;
  #totalAcquired = 0;
  #credentialVersion = 1;
  #credentialRotations = 0;
  #closed = false;

  constructor(options: {
    readonly config: PoolConfig;
    readonly clock: ClockPort;
    readonly createConnection: (credentialVersion: number) => Promise<TConnection>;
    readonly destroyConnection: (conn: TConnection) => Promise<void>;
    readonly probeConnection?: (conn: TConnection) => Promise<boolean>;
  }) {
    this.#config = {
      min: Math.max(0, options.config.min),
      max: Math.max(1, options.config.max),
      acquireTimeoutMs: options.config.acquireTimeoutMs ?? 3000,
      idleTimeoutMs: options.config.idleTimeoutMs ?? 30_000,
      maxLifetimeMs: options.config.maxLifetimeMs ?? 300_000,
      healthProbeIntervalMs: options.config.healthProbeIntervalMs ?? 15_000,
    };
    this.#clock = options.clock;
    this.#createConnection = options.createConnection;
    this.#destroyConnection = options.destroyConnection;
    if (options.probeConnection !== undefined) {
      this.#probeConnection = options.probeConnection;
    }
  }

  async acquire(): Promise<Result<TConnection, PlatformFault>> {
    if (this.#closed) {
      return err(transientFault("POOL_CLOSED", "Connection pool has been closed."));
    }
    const now = this.#clock.monotonicMs();
    while (this.#idle.length > 0) {
      const entry = this.#idle.pop();
      if (entry === undefined) {
        break;
      }
      const expired =
        now - entry.createdAtMs > this.#config.maxLifetimeMs ||
        now - entry.lastUsedAtMs > this.#config.idleTimeoutMs ||
        entry.credentialVersion < this.#credentialVersion;
      if (expired) {
        void this.#destroyConnection(entry.connection);
        continue;
      }
      this.#activeCount += 1;
      this.#totalAcquired += 1;
      return ok(entry.connection);
    }

    if (this.#activeCount + this.#idle.length < this.#config.max) {
      this.#activeCount += 1;
      this.#totalAcquired += 1;
      try {
        const conn = await this.#createConnection(this.#credentialVersion);
        return ok(conn);
      } catch {
        this.#activeCount = Math.max(0, this.#activeCount - 1);
        return err(
          transientFault("CONNECTION_CREATE_FAILED", "Failed to open pooled connection.", 100),
        );
      }
    }

    return new Promise<Result<TConnection, PlatformFault>>((resolve) => {
      const entry = {
        resolve,
        timer: setTimeout(() => {
          const idx = this.#waiters.indexOf(entry);
          if (idx !== -1) {
            this.#waiters.splice(idx, 1);
          }
          resolve(
            err(
              transientFault(
                "POOL_ACQUIRE_TIMEOUT",
                `Timed out waiting for connection after ${this.#config.acquireTimeoutMs}ms.`,
                100,
              ),
            ),
          );
        }, this.#config.acquireTimeoutMs),
      };
      entry.timer.unref();
      this.#waiters.push(entry);
    });
  }

  release(connection: TConnection): void {
    const waiter = this.#waiters.shift();
    if (waiter !== undefined) {
      clearTimeout(waiter.timer);
      this.#totalAcquired += 1;
      waiter.resolve(ok(connection));
      return;
    }
    this.#activeCount = Math.max(0, this.#activeCount - 1);
    if (this.#closed) {
      void this.#destroyConnection(connection);
      return;
    }
    const now = this.#clock.monotonicMs();
    this.#idle.push({
      connection,
      createdAtMs: now,
      lastUsedAtMs: now,
      credentialVersion: this.#credentialVersion,
    });
  }

  async rotateCredentials(): Promise<void> {
    this.#credentialVersion += 1;
    this.#credentialRotations += 1;
    const stale = this.#idle.splice(0);
    await Promise.all(stale.map(async (item) => this.#destroyConnection(item.connection)));
  }

  async runHealthProbe(): Promise<boolean> {
    const probeTarget = this.#idle[0];
    if (probeTarget === undefined || this.#probeConnection === undefined) {
      await Promise.resolve();
      return !this.#closed;
    }
    return this.#probeConnection(probeTarget.connection);
  }

  getMetrics(): PoolMetrics {
    return {
      total: this.#activeCount + this.#idle.length,
      active: this.#activeCount,
      idle: this.#idle.length,
      waitQueueDepth: this.#waiters.length,
      totalAcquired: this.#totalAcquired,
      credentialRotations: this.#credentialRotations,
    };
  }

  async dispose(): Promise<void> {
    this.#closed = true;
    for (const waiter of this.#waiters.splice(0)) {
      clearTimeout(waiter.timer);
      waiter.resolve(err(transientFault("POOL_CLOSED", "Connection pool shutting down.")));
    }
    const toDestroy = this.#idle.splice(0);
    await Promise.all(toDestroy.map(async (item) => this.#destroyConnection(item.connection)));
  }
}
