import { err, ok, transientFault } from "../../result-pipeline/index.js";

import type { ClockPort } from "../../domain/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { PoolConfig } from "../types/pool_config.js";
import type { PoolMetrics } from "../types/pool_metrics.js";

export class ConnectionPoolManager<TConnection> {
  readonly #config: {
    readonly min: number;
    readonly max: number;
    readonly acquireTimeoutMs: number;
    readonly idleTimeoutMs: number;
    readonly maxLifetimeMs: number;
    readonly healthProbeIntervalMs: number;
    readonly leakDetectionThresholdMs: number | undefined;
  };
  readonly #clock: ClockPort;
  readonly #createConnection: (credentialVersion: number) => Promise<TConnection>;
  readonly #destroyConnection: (conn: TConnection) => Promise<void>;
  readonly #probeConnection?: (conn: TConnection) => Promise<boolean>;
  readonly #onLeakDetected?: (info: {
    readonly connection: TConnection;
    readonly heldMs: number;
    readonly acquiredAtMs: number;
  }) => void;

  readonly #idle: Array<{
    readonly connection: TConnection;
    readonly createdAtMs: number;
    readonly lastUsedAtMs: number;
    readonly credentialVersion: number;
  }> = [];
  readonly #checkedOut = new Map<
    TConnection,
    {
      readonly createdAtMs: number;
      readonly credentialVersion: number;
      readonly acquiredAtMs: number;
      readonly leakTimer?: ReturnType<typeof setTimeout>;
    }
  >();
  readonly #waiters: Array<{
    readonly resolve: (res: Result<TConnection, PlatformFault>) => void;
    readonly timer: ReturnType<typeof setTimeout>;
    readonly cleanupAbort?: () => void;
    settled: boolean;
  }> = [];
  readonly #drainResolvers: Array<() => void> = [];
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
    readonly onLeakDetected?: (info: {
      readonly connection: TConnection;
      readonly heldMs: number;
      readonly acquiredAtMs: number;
    }) => void;
  }) {
    const { min, max } = options.config;
    if (!Number.isFinite(min) || min < 0) {
      throw new RangeError("Pool config min must be a finite non-negative number.");
    }
    if (!Number.isFinite(max) || max < 1) {
      throw new RangeError("Pool config max must be a finite number >= 1.");
    }
    const normalizedMin = Math.floor(min);
    const normalizedMax = Math.floor(max);
    if (normalizedMin > normalizedMax) {
      throw new RangeError("Pool config min must not exceed max.");
    }

    const acquireTimeoutMs = options.config.acquireTimeoutMs ?? 3000;
    const idleTimeoutMs = options.config.idleTimeoutMs ?? 30_000;
    const maxLifetimeMs = options.config.maxLifetimeMs ?? 300_000;
    const healthProbeIntervalMs = options.config.healthProbeIntervalMs ?? 15_000;
    const leakDetectionThresholdMs = options.config.leakDetectionThresholdMs;

    if (!Number.isFinite(acquireTimeoutMs) || acquireTimeoutMs < 0) {
      throw new RangeError("Pool config acquireTimeoutMs must be a finite non-negative number.");
    }
    if (!Number.isFinite(idleTimeoutMs) || idleTimeoutMs < 0) {
      throw new RangeError("Pool config idleTimeoutMs must be a finite non-negative number.");
    }
    if (!Number.isFinite(maxLifetimeMs) || maxLifetimeMs <= 0) {
      throw new RangeError("Pool config maxLifetimeMs must be a finite positive number.");
    }
    if (!Number.isFinite(healthProbeIntervalMs) || healthProbeIntervalMs <= 0) {
      throw new RangeError("Pool config healthProbeIntervalMs must be a finite positive number.");
    }
    if (
      leakDetectionThresholdMs !== undefined &&
      (!Number.isFinite(leakDetectionThresholdMs) || leakDetectionThresholdMs <= 0)
    ) {
      throw new RangeError(
        "Pool config leakDetectionThresholdMs must be a finite positive number.",
      );
    }

    this.#config = {
      min: normalizedMin,
      max: normalizedMax,
      acquireTimeoutMs,
      idleTimeoutMs,
      maxLifetimeMs,
      healthProbeIntervalMs,
      leakDetectionThresholdMs,
    };
    this.#clock = options.clock;
    this.#createConnection = options.createConnection;
    this.#destroyConnection = options.destroyConnection;
    if (options.probeConnection !== undefined) {
      this.#probeConnection = options.probeConnection;
    }
    if (options.onLeakDetected !== undefined) {
      this.#onLeakDetected = options.onLeakDetected;
    }
  }

  async prewarm(): Promise<void> {
    if (this.#closed) {
      return;
    }
    const currentTotal = this.#activeCount + this.#idle.length;
    const count = Math.min(
      Math.max(0, this.#config.min - currentTotal),
      Math.max(0, this.#config.max - currentTotal),
    );
    if (count <= 0) {
      return;
    }
    this.#activeCount += count;
    const credVer = this.#credentialVersion;
    const tasks = Array.from({ length: count }, async () => {
      try {
        const conn = await this.#createConnection(credVer);
        const now = this.#clock.monotonicMs();
        if (this.#closed || credVer < this.#credentialVersion) {
          this.#activeCount = Math.max(0, this.#activeCount - 1);
          await this.#safeDestroy(conn);
          this.#notifyDrainIfEmpty();
          return;
        }
        const waiter = this.#shiftActiveWaiter();
        if (waiter !== undefined) {
          this.#trackCheckedOut(conn, now, credVer, now);
          this.#totalAcquired += 1;
          waiter.resolve(ok(conn));
          return;
        }
        this.#activeCount = Math.max(0, this.#activeCount - 1);
        this.#idle.push({
          connection: conn,
          createdAtMs: now,
          lastUsedAtMs: now,
          credentialVersion: credVer,
        });
        this.#notifyDrainIfEmpty();
      } catch {
        this.#activeCount = Math.max(0, this.#activeCount - 1);
        this.#notifyDrainIfEmpty();
        this.#serviceNextWaiter();
      }
    });
    await Promise.allSettled(tasks);
  }

  async acquire(options?: {
    readonly signal?: AbortSignal | undefined;
  }): Promise<Result<TConnection, PlatformFault>> {
    if (this.#closed) {
      return err(transientFault("POOL_CLOSED", "Connection pool has been closed."));
    }
    const signal = options?.signal;
    if (signal?.aborted === true) {
      return err(transientFault("POOL_ACQUIRE_ABORTED", "Connection acquire aborted."));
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
        void this.#safeDestroy(entry.connection);
        continue;
      }
      this.#activeCount += 1;
      this.#totalAcquired += 1;
      this.#trackCheckedOut(entry.connection, entry.createdAtMs, entry.credentialVersion, now);
      return ok(entry.connection);
    }

    if (this.#activeCount + this.#idle.length < this.#config.max) {
      this.#activeCount += 1;
      const credVer = this.#credentialVersion;
      try {
        const conn = await this.#createConnection(credVer);
        const createdAtMs = this.#clock.monotonicMs();
        if (this.#isClosed()) {
          this.#activeCount = Math.max(0, this.#activeCount - 1);
          void this.#safeDestroy(conn);
          this.#notifyDrainIfEmpty();
          return err(transientFault("POOL_CLOSED", "Connection pool has been closed."));
        }
        if (ConnectionPoolManager.#isSignalAborted(signal)) {
          this.#activeCount = Math.max(0, this.#activeCount - 1);
          if (credVer < this.#credentialVersion) {
            void this.#safeDestroy(conn);
          } else {
            this.#idle.push({
              connection: conn,
              createdAtMs,
              lastUsedAtMs: createdAtMs,
              credentialVersion: credVer,
            });
          }
          this.#notifyDrainIfEmpty();
          this.#serviceNextWaiter();
          return err(transientFault("POOL_ACQUIRE_ABORTED", "Connection acquire aborted."));
        }
        this.#totalAcquired += 1;
        this.#trackCheckedOut(conn, createdAtMs, credVer, createdAtMs);
        return ok(conn);
      } catch {
        this.#activeCount = Math.max(0, this.#activeCount - 1);
        this.#notifyDrainIfEmpty();
        this.#serviceNextWaiter();
        return err(
          transientFault("CONNECTION_CREATE_FAILED", "Failed to open pooled connection.", 100),
        );
      }
    }

    return new Promise<Result<TConnection, PlatformFault>>((resolve) => {
      const waiter: {
        readonly resolve: (res: Result<TConnection, PlatformFault>) => void;
        readonly timer: ReturnType<typeof setTimeout>;
        cleanupAbort?: () => void;
        settled: boolean;
      } = {
        resolve,
        timer: setTimeout(() => {
          if (waiter.settled) {
            return;
          }
          waiter.settled = true;
          waiter.cleanupAbort?.();
          const idx = this.#waiters.indexOf(waiter);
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
        settled: false,
      };
      waiter.timer.unref();
      if (signal !== undefined) {
        const onAbort = (): void => {
          if (waiter.settled) {
            return;
          }
          waiter.settled = true;
          clearTimeout(waiter.timer);
          const idx = this.#waiters.indexOf(waiter);
          if (idx !== -1) {
            this.#waiters.splice(idx, 1);
          }
          resolve(err(transientFault("POOL_ACQUIRE_ABORTED", "Connection acquire aborted.")));
        };
        signal.addEventListener("abort", onAbort, { once: true });
        waiter.cleanupAbort = () => {
          signal.removeEventListener("abort", onAbort);
        };
      }
      this.#waiters.push(waiter);
    });
  }

  release(connection: TConnection): void {
    const meta = this.#checkedOut.get(connection);
    if (meta === undefined) {
      return;
    }
    if (meta.leakTimer !== undefined) {
      clearTimeout(meta.leakTimer);
    }
    this.#checkedOut.delete(connection);

    const now = this.#clock.monotonicMs();
    const expired =
      this.#closed ||
      now - meta.createdAtMs > this.#config.maxLifetimeMs ||
      meta.credentialVersion < this.#credentialVersion;

    if (expired) {
      this.#activeCount = Math.max(0, this.#activeCount - 1);
      void this.#safeDestroy(connection);
      this.#notifyDrainIfEmpty();
      if (!this.#closed) {
        this.#serviceNextWaiter();
      }
      return;
    }

    const waiter = this.#shiftActiveWaiter();
    if (waiter !== undefined) {
      this.#totalAcquired += 1;
      this.#trackCheckedOut(connection, meta.createdAtMs, meta.credentialVersion, now);
      waiter.resolve(ok(connection));
      return;
    }

    this.#activeCount = Math.max(0, this.#activeCount - 1);
    this.#idle.push({
      connection,
      createdAtMs: meta.createdAtMs,
      lastUsedAtMs: now,
      credentialVersion: meta.credentialVersion,
    });
    this.#notifyDrainIfEmpty();
  }

  async destroy(connection: TConnection): Promise<void> {
    const meta = this.#checkedOut.get(connection);
    if (meta !== undefined) {
      if (meta.leakTimer !== undefined) {
        clearTimeout(meta.leakTimer);
      }
      this.#checkedOut.delete(connection);
      this.#activeCount = Math.max(0, this.#activeCount - 1);
      await this.#safeDestroy(connection);
      this.#notifyDrainIfEmpty();
      if (!this.#closed) {
        this.#serviceNextWaiter();
      }
      return;
    }
    const idleIdx = this.#idle.findIndex((entry) => entry.connection === connection);
    if (idleIdx !== -1) {
      const removed = this.#idle.splice(idleIdx, 1)[0];
      if (removed !== undefined) {
        await this.#safeDestroy(removed.connection);
      }
    }
  }

  detectLeaks(): ReadonlyArray<{ readonly connection: TConnection; readonly heldMs: number }> {
    const threshold = this.#config.leakDetectionThresholdMs;
    if (threshold === undefined) {
      return [];
    }
    const now = this.#clock.monotonicMs();
    const leaks: Array<{ readonly connection: TConnection; readonly heldMs: number }> = [];
    for (const [connection, meta] of this.#checkedOut) {
      const heldMs = now - meta.acquiredAtMs;
      if (heldMs >= threshold) {
        leaks.push({ connection, heldMs });
      }
    }
    return leaks;
  }

  async rotateCredentials(): Promise<void> {
    this.#credentialVersion += 1;
    this.#credentialRotations += 1;
    const stale = this.#idle.splice(0);
    await Promise.allSettled(stale.map(async (item) => this.#safeDestroy(item.connection)));
  }

  async runHealthProbe(): Promise<boolean> {
    if (this.#closed) {
      return false;
    }
    if (this.#probeConnection === undefined) {
      await Promise.resolve();
      return true;
    }
    const probeFn = this.#probeConnection;
    const snapshot = this.#idle.splice(0);
    if (snapshot.length === 0) {
      return !this.#closed;
    }
    this.#activeCount += snapshot.length;
    const outcomes = await Promise.all(
      snapshot.map(async (entry) => {
        let healthy: boolean;
        try {
          healthy = await probeFn(entry.connection);
        } catch {
          healthy = false;
        }
        const now = this.#clock.monotonicMs();
        const expired =
          this.#isClosed() ||
          now - entry.createdAtMs > this.#config.maxLifetimeMs ||
          now - entry.lastUsedAtMs > this.#config.idleTimeoutMs ||
          entry.credentialVersion < this.#credentialVersion;

        if (!healthy || expired) {
          this.#activeCount = Math.max(0, this.#activeCount - 1);
          await this.#safeDestroy(entry.connection);
          this.#notifyDrainIfEmpty();
          if (!this.#isClosed()) {
            this.#serviceNextWaiter();
          }
          return false;
        }

        const waiter = this.#shiftActiveWaiter();
        if (waiter !== undefined) {
          this.#totalAcquired += 1;
          this.#trackCheckedOut(entry.connection, entry.createdAtMs, entry.credentialVersion, now);
          waiter.resolve(ok(entry.connection));
          return true;
        }

        this.#activeCount = Math.max(0, this.#activeCount - 1);
        this.#idle.push({
          connection: entry.connection,
          createdAtMs: entry.createdAtMs,
          lastUsedAtMs: entry.lastUsedAtMs,
          credentialVersion: entry.credentialVersion,
        });
        this.#notifyDrainIfEmpty();
        return true;
      }),
    );
    return !this.#isClosed() && outcomes.every(Boolean);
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

  async dispose(graceMs = 5000): Promise<void> {
    this.#closed = true;
    for (const waiter of this.#waiters.splice(0)) {
      if (waiter.settled) {
        continue;
      }
      waiter.settled = true;
      clearTimeout(waiter.timer);
      waiter.cleanupAbort?.();
      waiter.resolve(err(transientFault("POOL_CLOSED", "Connection pool shutting down.")));
    }

    const idleToDestroy = this.#idle.splice(0);
    await Promise.allSettled(idleToDestroy.map(async (item) => this.#safeDestroy(item.connection)));

    if (this.#checkedOut.size > 0 && Number.isFinite(graceMs) && graceMs > 0) {
      await new Promise<void>((resolve) => {
        let done = false;
        const timerRef: { id: ReturnType<typeof setTimeout> | undefined } = { id: undefined };
        const finish = (): void => {
          if (done) {
            return;
          }
          done = true;
          if (timerRef.id !== undefined) {
            clearTimeout(timerRef.id);
          }
          const idx = this.#drainResolvers.indexOf(finish);
          if (idx !== -1) {
            this.#drainResolvers.splice(idx, 1);
          }
          resolve();
        };
        timerRef.id = setTimeout(finish, graceMs);
        timerRef.id.unref();
        this.#drainResolvers.push(finish);
        if (this.#checkedOut.size === 0) {
          finish();
        }
      });
    }

    const remaining: TConnection[] = [];
    for (const [conn, meta] of this.#checkedOut) {
      if (meta.leakTimer !== undefined) {
        clearTimeout(meta.leakTimer);
      }
      remaining.push(conn);
    }
    this.#checkedOut.clear();
    this.#activeCount = Math.max(0, this.#activeCount - remaining.length);
    await Promise.allSettled(remaining.map(async (conn) => this.#safeDestroy(conn)));
  }

  #trackCheckedOut(
    connection: TConnection,
    createdAtMs: number,
    credentialVersion: number,
    acquiredAtMs: number,
  ): void {
    const threshold = this.#config.leakDetectionThresholdMs;
    let leakTimer: ReturnType<typeof setTimeout> | undefined;
    if (threshold !== undefined && this.#onLeakDetected !== undefined) {
      const onLeak = this.#onLeakDetected;
      leakTimer = setTimeout(() => {
        const activeMeta = this.#checkedOut.get(connection);
        if (activeMeta === undefined || activeMeta.acquiredAtMs !== acquiredAtMs) {
          return;
        }
        try {
          onLeak({
            connection,
            heldMs: this.#clock.monotonicMs() - activeMeta.acquiredAtMs,
            acquiredAtMs: activeMeta.acquiredAtMs,
          });
        } catch {
          // Never allow leak callback failures to escape timer execution.
        }
      }, threshold);
      leakTimer.unref();
    }
    this.#checkedOut.set(connection, {
      createdAtMs,
      credentialVersion,
      acquiredAtMs,
      ...(leakTimer === undefined ? {} : { leakTimer }),
    });
  }

  #shiftActiveWaiter() {
    while (this.#waiters.length > 0) {
      const waiter = this.#waiters.shift();
      if (waiter !== undefined && !waiter.settled) {
        waiter.settled = true;
        clearTimeout(waiter.timer);
        waiter.cleanupAbort?.();
        return waiter;
      }
    }
    return undefined;
  }

  #serviceNextWaiter(): void {
    if (this.#closed || this.#waiters.length === 0) {
      return;
    }
    if (this.#activeCount + this.#idle.length >= this.#config.max && this.#idle.length === 0) {
      return;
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
        void this.#safeDestroy(entry.connection);
        continue;
      }
      const waiter = this.#shiftActiveWaiter();
      if (waiter === undefined) {
        this.#idle.push(entry);
        return;
      }
      this.#activeCount += 1;
      this.#totalAcquired += 1;
      this.#trackCheckedOut(entry.connection, entry.createdAtMs, entry.credentialVersion, now);
      waiter.resolve(ok(entry.connection));
      return;
    }

    if (this.#activeCount + this.#idle.length >= this.#config.max) {
      return;
    }

    const waiter = this.#shiftActiveWaiter();
    if (waiter === undefined) {
      return;
    }

    this.#activeCount += 1;
    const credVer = this.#credentialVersion;
    void this.#createForWaiter(waiter, credVer);
  }

  async #createForWaiter(
    waiter: { readonly resolve: (res: Result<TConnection, PlatformFault>) => void },
    credVer: number,
  ): Promise<void> {
    try {
      const conn = await this.#createConnection(credVer);
      const createdAtMs = this.#clock.monotonicMs();
      if (this.#isClosed()) {
        this.#activeCount = Math.max(0, this.#activeCount - 1);
        void this.#safeDestroy(conn);
        this.#notifyDrainIfEmpty();
        waiter.resolve(err(transientFault("POOL_CLOSED", "Connection pool has been closed.")));
        return;
      }
      this.#totalAcquired += 1;
      this.#trackCheckedOut(conn, createdAtMs, credVer, createdAtMs);
      waiter.resolve(ok(conn));
    } catch {
      this.#activeCount = Math.max(0, this.#activeCount - 1);
      this.#notifyDrainIfEmpty();
      waiter.resolve(
        err(transientFault("CONNECTION_CREATE_FAILED", "Failed to open pooled connection.", 100)),
      );
      this.#serviceNextWaiter();
    }
  }

  #isClosed(): boolean {
    return this.#closed;
  }

  static #isSignalAborted(signal: AbortSignal | undefined): boolean {
    return signal?.aborted === true;
  }

  #notifyDrainIfEmpty(): void {
    if (this.#checkedOut.size === 0 && this.#drainResolvers.length > 0) {
      for (const resolve of this.#drainResolvers.splice(0)) {
        resolve();
      }
    }
  }

  async #safeDestroy(conn: TConnection): Promise<void> {
    try {
      await this.#destroyConnection(conn);
    } catch {
      // Never leak connection destruction errors as unhandled rejections.
    }
  }
}
