import type { ClockPort } from "../../domain/index.js";
import type { BrokerPort, RelationalStorePort } from "../../ports/index.js";

export class OutboxRelayWorker {
  readonly #database: RelationalStorePort;
  readonly #broker: BrokerPort;
  readonly #clock: ClockPort;
  readonly #batchSize: number;
  readonly #baseBackoffMs: number;
  readonly #pollIntervalMs: number;
  #timer: ReturnType<typeof setInterval> | null = null;
  #paused = false;

  constructor(options: {
    readonly database: RelationalStorePort;
    readonly broker: BrokerPort;
    readonly clock: ClockPort;
    readonly batchSize?: number;
    readonly baseBackoffMs?: number;
    readonly pollIntervalMs?: number;
  }) {
    this.#database = options.database;
    this.#broker = options.broker;
    this.#clock = options.clock;
    this.#batchSize = Math.max(1, options.batchSize ?? 200);
    this.#baseBackoffMs = Math.max(1, options.baseBackoffMs ?? 50);
    this.#pollIntervalMs = Math.max(10, options.pollIntervalMs ?? 50);
  }

  start(): void {
    if (this.#timer !== null) {
      return;
    }
    this.#paused = false;
    this.#timer = setInterval(() => {
      void this.relayOnce();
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

  async relayOnce(): Promise<{
    readonly dispatched: number;
    readonly deadLettered: number;
    readonly retried: number;
  }> {
    if (this.#paused) {
      return { dispatched: 0, deadLettered: 0, retried: 0 };
    }
    const nowMs = this.#clock.nowMs();
    const pendingRes = await this.#database.fetchPendingOutboxMessages(this.#batchSize, nowMs);
    if (!pendingRes.ok) {
      return { dispatched: 0, deadLettered: 0, retried: 0 };
    }

    let dispatched = 0;
    let deadLettered = 0;
    let retried = 0;

    await pendingRes.value.reduce<Promise<void>>(async (chain, msg) => {
      await chain;
      const attemptNum = msg.attempts + 1;
      const pubRes = await this.#broker.publish({ ...msg, attempts: attemptNum });
      if (pubRes.ok) {
        await this.#database.updateOutboxMessage(msg.id, {
          status: "dispatched",
          attempts: attemptNum,
        });
        dispatched += 1;
        return;
      }

      if (attemptNum >= msg.maxAttempts) {
        await this.#broker.publishToDlq(
          { ...msg, attempts: attemptNum, status: "dead_letter", lastError: pubRes.error.message },
          pubRes.error.message,
        );
        await this.#database.updateOutboxMessage(msg.id, {
          status: "dead_letter",
          attempts: attemptNum,
          lastError: pubRes.error.message,
        });
        deadLettered += 1;
        return;
      }

      const maxDelay = this.#baseBackoffMs * 2 ** Math.min(attemptNum, 10);
      const jitteredDelay = Math.max(1, Math.floor(Math.random() * maxDelay));
      await this.#database.updateOutboxMessage(msg.id, {
        attempts: attemptNum,
        deliverAfterMs: nowMs + jitteredDelay,
        lastError: pubRes.error.message,
      });
      retried += 1;
    }, Promise.resolve());

    return { dispatched, deadLettered, retried };
  }
}
