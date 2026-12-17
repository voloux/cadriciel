import type { ClockPort } from "../../domain/index.js";
import type {
  BrokerPort,
  LockHandle,
  LockPort,
  OutboxMessageRecord,
  RelationalStorePort,
} from "../../ports/index.js";

export class OutboxRelayWorker {
  readonly #database: RelationalStorePort;
  readonly #broker: BrokerPort;
  readonly #clock: ClockPort;
  readonly #batchSize: number;
  readonly #baseBackoffMs: number;
  readonly #maxBackoffMs: number;
  readonly #backoffMultiplier: number;
  readonly #jitterStrategy: "full" | "equal" | "none";
  readonly #pollIntervalMs: number;
  readonly #lockPort: LockPort | undefined;
  readonly #lockResourceKey: string;
  readonly #lockOwnerId: string;
  readonly #lockTtlMs: number;
  readonly #onError:
    | ((error: unknown, context?: { readonly messageId?: string; readonly phase: string }) => void)
    | undefined;
  readonly #onDeadLetter: ((message: OutboxMessageRecord, reason: string) => void) | undefined;
  readonly #onDispatched: ((message: OutboxMessageRecord) => void) | undefined;

  #timer: ReturnType<typeof setInterval> | null = null;
  #paused = false;
  #inFlightPromise: Promise<{
    readonly dispatched: number;
    readonly deadLettered: number;
    readonly retried: number;
  }> | null = null;

  constructor(options: {
    readonly database: RelationalStorePort;
    readonly broker: BrokerPort;
    readonly clock: ClockPort;
    readonly batchSize?: number;
    readonly baseBackoffMs?: number;
    readonly maxBackoffMs?: number;
    readonly backoffMultiplier?: number;
    readonly jitterStrategy?: "full" | "equal" | "none";
    readonly pollIntervalMs?: number;
    readonly lockPort?: LockPort;
    readonly lockResourceKey?: string;
    readonly lockOwnerId?: string;
    readonly lockTtlMs?: number;
    readonly onError?: (
      error: unknown,
      context?: { readonly messageId?: string; readonly phase: string },
    ) => void;
    readonly onDeadLetter?: (message: OutboxMessageRecord, reason: string) => void;
    readonly onDispatched?: (message: OutboxMessageRecord) => void;
  }) {
    this.#database = options.database;
    this.#broker = options.broker;
    this.#clock = options.clock;
    this.#batchSize = Math.max(1, Math.floor(OutboxRelayWorker.#finiteOr(options.batchSize, 200)));
    this.#baseBackoffMs = Math.max(1, OutboxRelayWorker.#finiteOr(options.baseBackoffMs, 50));
    this.#maxBackoffMs = Math.max(
      this.#baseBackoffMs,
      OutboxRelayWorker.#finiteOr(options.maxBackoffMs, 60_000),
    );
    this.#backoffMultiplier = Math.max(
      1,
      OutboxRelayWorker.#finiteOr(options.backoffMultiplier, 2),
    );
    this.#jitterStrategy = options.jitterStrategy ?? "full";
    this.#pollIntervalMs = Math.max(10, OutboxRelayWorker.#finiteOr(options.pollIntervalMs, 50));
    this.#lockPort = options.lockPort;
    this.#lockResourceKey = options.lockResourceKey ?? "outbox:relay";
    this.#lockOwnerId = options.lockOwnerId ?? "outbox-relay-worker";
    this.#lockTtlMs = Math.max(
      1000,
      OutboxRelayWorker.#finiteOr(options.lockTtlMs, Math.max(5000, this.#pollIntervalMs * 10)),
    );
    this.#onError = options.onError;
    this.#onDeadLetter = options.onDeadLetter;
    this.#onDispatched = options.onDispatched;
  }

  start(): void {
    if (this.#timer !== null) {
      return;
    }
    this.#paused = false;
    this.#timer = setInterval(() => {
      if (this.#paused || this.#inFlightPromise !== null) {
        return;
      }
      void this.#pollOnce();
    }, this.#pollIntervalMs);
    this.#timer.unref();
  }

  pause(): void {
    this.#paused = true;
    if (this.#timer !== null) {
      clearInterval(this.#timer);
      this.#timer = null;
    }
  }

  async stop(graceMs?: number): Promise<void> {
    this.pause();
    const inFlight = this.#inFlightPromise;
    if (inFlight === null) {
      return;
    }
    const waitInFlight = async (): Promise<void> => {
      try {
        await inFlight;
      } catch {
        // Errors are already handled inside #executeRelayBatch.
      }
    };
    const settledInFlight = waitInFlight();
    if (graceMs === undefined || !Number.isFinite(graceMs) || graceMs < 0) {
      await settledInFlight;
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        settledInFlight,
        new Promise<void>((resolve) => {
          timer = setTimeout(resolve, graceMs);
          timer.unref();
        }),
      ]);
    } finally {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    }
  }

  async relayOnce(): Promise<{
    readonly dispatched: number;
    readonly deadLettered: number;
    readonly retried: number;
  }> {
    if (this.#paused) {
      return { dispatched: 0, deadLettered: 0, retried: 0 };
    }
    if (this.#inFlightPromise !== null) {
      return this.#inFlightPromise;
    }

    const batchPromise = this.#executeRelayBatch();
    this.#inFlightPromise = batchPromise;
    try {
      return await batchPromise;
    } finally {
      if (this.#inFlightPromise === batchPromise) {
        this.#inFlightPromise = null;
      }
    }
  }

  async #pollOnce(): Promise<void> {
    try {
      await this.relayOnce();
    } catch (error) {
      this.#reportError(error, { phase: "poll" });
    }
  }

  async #executeRelayBatch(): Promise<{
    readonly dispatched: number;
    readonly deadLettered: number;
    readonly retried: number;
  }> {
    let dispatched = 0;
    let deadLettered = 0;
    let retried = 0;
    let lockHandle: LockHandle | null = null;

    try {
      if (this.#lockPort !== undefined) {
        const lockRes = await this.#lockPort.acquire(this.#lockResourceKey, {
          ownerId: this.#lockOwnerId,
          ttlMs: this.#lockTtlMs,
        });
        if (!lockRes.ok) {
          this.#reportError(lockRes.error, { phase: "lockAcquire" });
          return { dispatched: 0, deadLettered: 0, retried: 0 };
        }
        if (lockRes.value === null) {
          return { dispatched: 0, deadLettered: 0, retried: 0 };
        }
        lockHandle = lockRes.value;
      }

      if (this.#paused) {
        return { dispatched: 0, deadLettered: 0, retried: 0 };
      }

      const fetchNowMs = this.#clock.nowMs();
      const pendingRes = await this.#database.fetchPendingOutboxMessages(
        this.#batchSize,
        fetchNowMs,
      );
      if (!pendingRes.ok) {
        this.#reportError(pendingRes.error, { phase: "fetchPending" });
        return { dispatched: 0, deadLettered: 0, retried: 0 };
      }

      await pendingRes.value.reduce<Promise<void>>(async (chain, msg) => {
        await chain;
        if (this.#paused) {
          return;
        }
        try {
          const msgNowMs = this.#clock.nowMs();
          const attemptNum = msg.attempts + 1;
          const pubRes = await this.#broker.publish({ ...msg, attempts: attemptNum });
          if (pubRes.ok) {
            const updateRes = await this.#database.updateOutboxMessage(msg.id, {
              status: "dispatched",
              attempts: attemptNum,
            });
            if (!updateRes.ok) {
              this.#reportError(updateRes.error, { messageId: msg.id, phase: "updateDispatched" });
              return;
            }
            dispatched += 1;
            this.#safeInvoke(() => {
              this.#onDispatched?.({ ...msg, status: "dispatched", attempts: attemptNum });
            });
            return;
          }

          if (attemptNum >= msg.maxAttempts) {
            const dlqRecord: OutboxMessageRecord = {
              ...msg,
              attempts: attemptNum,
              status: "dead_letter",
              lastError: pubRes.error.message,
            };
            const dlqRes = await this.#broker.publishToDlq(dlqRecord, pubRes.error.message);
            if (!dlqRes.ok) {
              this.#reportError(dlqRes.error, { messageId: msg.id, phase: "publishToDlq" });
              return;
            }
            const updateRes = await this.#database.updateOutboxMessage(msg.id, {
              status: "dead_letter",
              attempts: attemptNum,
              lastError: pubRes.error.message,
            });
            if (!updateRes.ok) {
              this.#reportError(updateRes.error, { messageId: msg.id, phase: "updateDeadLetter" });
              return;
            }
            deadLettered += 1;
            this.#safeInvoke(() => {
              this.#onDeadLetter?.(dlqRecord, pubRes.error.message);
            });
            return;
          }

          const delay = this.#computeBackoffDelay(attemptNum);
          const updateRes = await this.#database.updateOutboxMessage(msg.id, {
            attempts: attemptNum,
            deliverAfterMs: msgNowMs + delay,
            lastError: pubRes.error.message,
          });
          if (!updateRes.ok) {
            this.#reportError(updateRes.error, { messageId: msg.id, phase: "updateRetry" });
            return;
          }
          retried += 1;
        } catch (error) {
          this.#reportError(error, { messageId: msg.id, phase: "processMessage" });
        }
      }, Promise.resolve());

      return { dispatched, deadLettered, retried };
    } catch (error) {
      this.#reportError(error, { phase: "relayBatch" });
      return { dispatched, deadLettered, retried };
    } finally {
      if (lockHandle !== null) {
        try {
          await lockHandle.release();
        } catch (releaseError) {
          this.#reportError(releaseError, { phase: "lockRelease" });
        }
      }
    }
  }

  #computeBackoffDelay(attemptNum: number): number {
    const exponent = Math.min(attemptNum, 20);
    const ceiling = Math.min(
      this.#maxBackoffMs,
      this.#baseBackoffMs * this.#backoffMultiplier ** exponent,
    );
    if (this.#jitterStrategy === "none") {
      return Math.max(1, Math.floor(ceiling));
    }
    if (this.#jitterStrategy === "equal") {
      return Math.max(1, Math.floor(ceiling / 2 + Math.random() * (ceiling / 2)));
    }
    return Math.max(1, Math.floor(Math.random() * ceiling));
  }

  #reportError(
    error: unknown,
    context: { readonly messageId?: string; readonly phase: string },
  ): void {
    this.#safeInvoke(() => {
      this.#onError?.(error, context);
    });
  }

  #safeInvoke(action: () => void): void {
    try {
      action();
    } catch {
      // Never allow observer callbacks to crash the outbox relay loop.
    }
  }

  static #finiteOr(value: number | undefined, fallback: number): number {
    if (value === undefined || !Number.isFinite(value)) {
      return fallback;
    }
    return value;
  }
}
