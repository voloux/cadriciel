import { err, transientFault } from "../../result-pipeline/index.js";

import type { ClockPort, IdGeneratorPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type { LockHandle, LockPort } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { DistributedLockOptions } from "../types/distributed_lock_options.js";

export class DistributedLockManager {
  readonly #lockPort: LockPort;
  readonly #ambientContext: AmbientContextStore;
  readonly #clock: ClockPort;
  readonly #ids: IdGeneratorPort;

  constructor(options: {
    readonly lockPort: LockPort;
    readonly ambientContext: AmbientContextStore;
    readonly clock: ClockPort;
    readonly ids: IdGeneratorPort;
  }) {
    this.#lockPort = options.lockPort;
    this.#ambientContext = options.ambientContext;
    this.#clock = options.clock;
    this.#ids = options.ids;
  }

  async withLock<TValue, TError>(
    resourceKey: string,
    options: DistributedLockOptions,
    fn: (lock: LockHandle) => Promise<Result<TValue, TError>>,
  ): Promise<Result<TValue, TError | PlatformFault>> {
    const ttlMs = options.ttlMs ?? 5000;
    const renewIntervalMs = options.renewIntervalMs ?? Math.max(50, Math.floor(ttlMs / 2));
    const acquireTimeoutMs = options.acquireTimeoutMs ?? 2000;
    const retryDelayMs = options.retryDelayMs ?? 20;
    const ownerId = this.#ids.nextId();
    const deadlineMs = this.#clock.monotonicMs() + acquireTimeoutMs;

    const acquired = await this.#acquireWithRetry(
      resourceKey,
      ownerId,
      ttlMs,
      deadlineMs,
      retryDelayMs,
    );
    if (!acquired.ok) {
      return err(acquired.error);
    }
    const handle = acquired.value;

    const timer = setInterval(() => {
      void handle.renew(ttlMs);
    }, renewIntervalMs);
    timer.unref();

    try {
      return await this.#ambientContext.withFencingToken(
        resourceKey,
        handle.fencingToken,
        async () => fn(handle),
      );
    } finally {
      clearInterval(timer);
      await handle.release();
    }
  }

  async #acquireWithRetry(
    resourceKey: string,
    ownerId: string,
    ttlMs: number,
    deadlineMs: number,
    retryDelayMs: number,
  ): Promise<Result<LockHandle, PlatformFault>> {
    const attempt = await this.#lockPort.acquire(resourceKey, { ownerId, ttlMs });
    if (!attempt.ok) {
      return err(attempt.error);
    }
    if (attempt.value !== null) {
      return { ok: true, value: attempt.value };
    }
    if (this.#clock.monotonicMs() >= deadlineMs) {
      return err(
        transientFault(
          "LOCK_CONTENTION_TIMEOUT",
          `Could not acquire distributed lock for "${resourceKey}" within deadline.`,
          retryDelayMs,
        ),
      );
    }
    await new Promise<void>((resolve) => {
      const waitTimer = setTimeout(resolve, retryDelayMs);
      waitTimer.unref();
    });
    return this.#acquireWithRetry(resourceKey, ownerId, ttlMs, deadlineMs, retryDelayMs);
  }
}
